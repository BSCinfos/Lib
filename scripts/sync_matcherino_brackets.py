#!/usr/bin/env python3
"""Sincroniza brackets públicos do Matcherino para a API estática do BSCinfos.

A captura ocorre durante o carregamento normal de páginas públicas em navegador.
Não chama o endpoint de autenticação, não usa credenciais/cookies de conta e
remove identificadores internos de usuário antes de gravar o JSON público.
"""
from __future__ import annotations

import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(".")
EVENTS_FILE = ROOT / "api/matcherino_public.json"
OUT = ROOT / "api/matcherino_brackets.json"
BASE = "https://matcherino.com"
BACKFILL_IDS = ["207733", "216265"]
MAX_TOURNAMENTS = 60

PRIVATE_KEYS = {
    "authid", "userid", "user_id", "email", "password", "token",
    "accesstoken", "refreshtoken", "authorization", "cookie",
    "chatroomid", "createdby", "updatedby", "socialmediaidentifier",
    "socials", "participantinfo",
}


def safe_value(value, depth=0):
    """Conserva campos de jogo, mas remove propriedades de autenticação/conta."""
    if depth > 8:
        return None
    if isinstance(value, dict):
        result = {}
        for key, child in value.items():
            normalized = re.sub(r"[^a-z0-9_]", "", str(key).lower())
            if normalized in PRIVATE_KEYS:
                continue
            if normalized in {"team", "creator"} and isinstance(child, dict):
                # Os objetos de equipe podem trazer membros e identificadores privados.
                if normalized == "team":
                    result[str(key)] = safe_team(child, depth + 1)
                continue
            cleaned = safe_value(child, depth + 1)
            if cleaned is not None:
                result[str(key)] = cleaned
        return result
    if isinstance(value, list):
        return [item for item in (safe_value(x, depth + 1) for x in value) if item is not None][:1000]
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    return None


def safe_team(team, depth=0):
    if not isinstance(team, dict):
        return None
    return {
        key: safe_value(team.get(key), depth + 1)
        for key in ("id", "name", "avatar", "public", "complete")
        if team.get(key) is not None
    }


def safe_json_value(value):
    if isinstance(value, str):
        stripped = value.strip()
        if stripped.startswith("{") or stripped.startswith("["):
            try:
                return safe_value(json.loads(stripped))
            except (ValueError, TypeError):
                return value
    return safe_value(value)


def entrant_name(entrant):
    if not isinstance(entrant, dict):
        return ""
    team = entrant.get("team") or {}
    if isinstance(team, dict):
        nested = team.get("team") if isinstance(team.get("team"), dict) else {}
        return str(team.get("name") or nested.get("name") or entrant.get("name") or "")
    return str(entrant.get("name") or "")


def normalize_entrant(entrant):
    if not isinstance(entrant, dict):
        return None
    team = entrant.get("team") if isinstance(entrant.get("team"), dict) else {}
    return {
        "id": entrant.get("id"),
        "team_id": entrant.get("teamId") or team.get("id"),
        "name": entrant_name(entrant),
        "seed": entrant.get("seed"),
        "status": entrant.get("status"),
        "placement": entrant.get("placement"),
        "scores": safe_value(entrant.get("scores") or {}),
        "team": safe_team(team.get("team") if isinstance(team.get("team"), dict) else team),
    }


def resolve_entrant(reference, entrants):
    if not isinstance(reference, dict):
        return {"entrant_id": reference} if reference is not None else None
    entrant_id = reference.get("entrantId")
    entry = entrants.get(str(entrant_id), {})
    return {
        "entrant_id": entrant_id,
        "name": entry.get("name") or "",
        "team_id": entry.get("team_id"),
        "score": reference.get("score"),
        "ready_at": reference.get("readyAt"),
    }


def normalize_report(report):
    if not isinstance(report, dict):
        return safe_value(report)
    return {
        "game_number": report.get("gameNumber"),
        "set_number": report.get("setNumber"),
        "score_a": report.get("scoreA"),
        "score_b": report.get("scoreB"),
        "score_draw": report.get("scoreDraw"),
        "winner": safe_value(report.get("winner")),
        "properties": safe_value(report.get("properties") or {}),
        "created_at": report.get("createdAt"),
    }


def normalize_match(match, entrants):
    if not isinstance(match, dict):
        return None
    team_a = resolve_entrant(match.get("entrantA"), entrants)
    team_b = resolve_entrant(match.get("entrantB"), entrants)
    winner = safe_value(match.get("winner"))
    winner_name = ""
    if team_a and str(winner) == str(team_a.get("entrant_id")):
        winner_name = team_a.get("name") or ""
    elif team_b and str(winner) == str(team_b.get("entrant_id")):
        winner_name = team_b.get("name") or ""

    reports = [normalize_report(x) for x in (match.get("reports") or [])]
    played_sides = bool(team_a and team_a.get("name")) and bool(team_b and team_b.get("name"))
    status = str(match.get("status") or "").lower()
    score_confirmed = (
        played_sides
        and team_a.get("score") is not None
        and team_b.get("score") is not None
        and winner not in (None, 0, "0", 1, "1", "")
    )
    completed = played_sides and (bool(reports) or score_confirmed or status in {"done", "completed", "finalized"})
    players = []
    names = match.get("populateBrawlerNames")
    if isinstance(names, dict):
        for player in names.values():
            if not isinstance(player, dict):
                continue
            if player.get("name") or player.get("playerTag"):
                players.append({
                    "name": player.get("name") or "",
                    "name_color": player.get("nameColor") or "",
                    "player_tag": player.get("playerTag") or "",
                })

    return {
        "id": match.get("id"),
        "round_number": match.get("roundNum"),
        "match_number": match.get("matchNum"),
        "bracket_number": match.get("bracketNum"),
        "status": match.get("status"),
        "status_at": match.get("statusAt"),
        "created_at": match.get("createdAt"),
        "ended_at": match.get("endAt"),
        "team_a": team_a,
        "team_b": team_b,
        "winner": winner,
        "winner_name": winner_name,
        "is_bye": not played_sides,
        "is_completed": bool(completed),
        "loser": safe_value(match.get("loser")),
        "winner_match": match.get("winnerMatch"),
        "loser_match": match.get("loserMatch"),
        "winner_placement": match.get("winnerPlacement"),
        "match_winning_score": safe_value(match.get("matchWinningScore")),
        "match_set_winning_score": safe_value(match.get("matchSetWinningScore")),
        "games": reports,
        "bans": {
            "team_a": safe_value(match.get("bannedBrawlersEntrantA") or []),
            "team_b": safe_value(match.get("bannedBrawlersEntrantB") or []),
        },
        "picks": {
            "selected": safe_json_value(match.get("pickedBrawlers") or {}),
            "realtime": safe_json_value(match.get("pickedBrawlersRealtime") or {}),
            "phase_complete": bool(match.get("pickPhaseComplete")),
        },
        "players": players,
        "ban_phase_complete": bool(match.get("banPhaseComplete")),
        "brawl_stars_match_id": match.get("brawlStarsMatchId"),
        "brawl_stars_battle_region_id": match.get("brawlStarsBattleRegionId"),
        "brawl_stars_match_location_id": match.get("brawlStarsMatchLocationId"),
        "rounds_total": match.get("totalRounds"),
        "match_num_in_bracket": match.get("matchNum"),
    }

def normalize_standings(payload):
    body = payload.get("body") if isinstance(payload, dict) else payload
    if not isinstance(body, list):
        return []
    standings = []
    for item in body:
        if not isinstance(item, dict):
            continue
        entrant = item.get("entrant") if isinstance(item.get("entrant"), dict) else {}
        standings.append({
            "entrant_id": item.get("entrantId") or entrant.get("id"),
            "name": entrant_name(entrant),
            "placement": item.get("placement") or entrant.get("placement"),
            "wins": item.get("wins"),
            "losses": item.get("losses"),
            "draws": item.get("draws"),
            "match_points": item.get("matchPoints"),
            "game_win_percentage": item.get("gameWinPercentage"),
            "opponents_game_win_percentage": item.get("opponentsGameWinPercentage"),
            "opponents_match_win_percentage": item.get("opponentsMatchWinPercentage"),
            "scores": safe_value(entrant.get("scores") or {}),
        })
    return standings


def normalize_bracket(payload, tournament_id, meta, standings_payload=None):
    body = payload.get("body") if isinstance(payload, dict) else payload
    if not isinstance(body, list) or not body:
        return None
    bracket = next((x for x in body if isinstance(x, dict)), None)
    if not bracket:
        return None

    entrants = {}
    normalized_entrants = []
    for item in bracket.get("entrants") or []:
        normalized = normalize_entrant(item)
        if not normalized:
            continue
        if normalized.get("id") is not None:
            entrants[str(normalized["id"])] = normalized
        normalized_entrants.append(normalized)

    rounds = []
    for round_item in bracket.get("rounds") or []:
        if not isinstance(round_item, dict):
            continue
        rounds.append({
            "id": round_item.get("id"),
            "number": round_item.get("roundNum"),
            "status": round_item.get("status"),
            "created_at": round_item.get("createdAt"),
            "status_at": round_item.get("statusAt"),
            "standings": safe_value(round_item.get("standings") or []),
        })
    rounds.sort(key=lambda x: (x.get("number") is None, x.get("number") or 0))

    matches = [x for x in (normalize_match(item, entrants) for item in (bracket.get("matches") or [])) if x]
    matches.sort(key=lambda x: (
        x.get("round_number") is None, x.get("round_number") or 0,
        x.get("match_number") is None, x.get("match_number") or 0,
    ))

    config = bracket.get("config") if isinstance(bracket.get("config"), dict) else {}
    game_config = config.get("gameConfig") if isinstance(config.get("gameConfig"), dict) else {}
    standings = normalize_standings(standings_payload) if standings_payload else []

    return {
        "id": str(tournament_id),
        "bounty_id": bracket.get("bountyId"),
        "bracket_id": bracket.get("id"),
        "title": bracket.get("title") or meta.get("title") or ("Matcherino " + str(tournament_id)),
        "url": meta.get("url") or f"{BASE}/tournaments/{tournament_id}",
        "tier": meta.get("tier") or "",
        "region": meta.get("region") or "",
        "region_code": meta.get("region_code") or "",
        "status": bracket.get("status") or meta.get("status") or "",
        "phase": bracket.get("phase"),
        "start_at": bracket.get("startAt"),
        "created_at": bracket.get("createdAt"),
        "published_at": bracket.get("publishedAt"),
        "published": bracket.get("published"),
        "bracket_kind": bracket.get("kind"),
        "bracket_size": config.get("bracketSize"),
        "best_of_per_round": safe_value(config.get("matchBestOfPerRound") or {}),
        "set_best_of_per_round": safe_value(config.get("matchSetBestOfPerRound") or {}),
        "game_config": {
            "brawl_stars_ban_phase": game_config.get("brawlStarsBanPhase"),
            "brawl_stars_gadgets_allowed": game_config.get("brawlStarsGadgetsAllowed"),
            "brawl_stars_mode": game_config.get("brawlStarsMode"),
            "brawl_stars_match_location_pool": safe_value(game_config.get("brawlStarsMatchLocationPool") or {}),
            "brawl_stars_match_location_pool_per_round": safe_value(game_config.get("brawlStarsMatchLocationPoolPerRound") or {}),
        },
        "rounds": rounds,
        "entrants": normalized_entrants,
        "matches": matches,
        "standings": standings,
        "counts": {
            "rounds": len(rounds),
            "entrants": len(normalized_entrants),
            "matches": len(matches),
            "played_matches": sum(1 for match in matches if not match.get("is_bye")),
            "completed_matches": sum(1 for match in matches if match.get("is_completed")),
            "bye_matches": sum(1 for match in matches if match.get("is_bye")),
            "scheduled_matches": sum(1 for match in matches if str(match.get("status") or "").lower() in {"waiting", "pending", "ready"}),
            "reported_games": sum(len(match.get("games") or []) for match in matches if not match.get("is_bye")),
        },
        "source": "matcherino_public_bracket",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


def load_metadata():
    if not EVENTS_FILE.exists():
        return {}
    try:
        data = json.loads(EVENTS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}
    return {str(x.get("id")): x for x in data.get("events", []) if x.get("id")}


def old_catalog():
    if not OUT.exists():
        return {}
    try:
        data = json.loads(OUT.read_text(encoding="utf-8"))
        return {str(x.get("id")): x for x in data.get("tournaments", []) if x.get("id")}
    except Exception:
        return {}


def import_tournament(browser, tournament_id, meta, existing):
    page = browser.new_page(locale="en-US")
    captured = {"bracket": None, "standings": None}
    page_title = ""
    seen = set()

    def on_response(response):
        try:
            parsed = urlparse(response.url)
            host = (parsed.hostname or "").lower()
            if host != "matcherino.com" and not host.endswith(".matcherino.com"):
                return
            if response.request.method.upper() != "GET":
                return
            path = (parsed.path or "").rstrip("/")
            if "oauth" in path.lower() or path.endswith("/oauth2/token"):
                return
            if path not in {"/__api/brackets", "/__api/brackets/standings"}:
                return
            if "json" not in (response.headers.get("content-type") or "").lower():
                return
            key = (path, response.status)
            if key in seen:
                return
            seen.add(key)
            payload = response.json()
            if path.endswith("/standings"):
                captured["standings"] = payload
            else:
                captured["bracket"] = payload
        except Exception:
            return

    page.on("response", on_response)
    try:
        page.goto(f"{BASE}/tournaments/{tournament_id}",
                  wait_until="domcontentloaded", timeout=60000)
        page_title = page.title()
        page.wait_for_timeout(4500)
        try:
            page.wait_for_load_state("networkidle", timeout=4500)
        except Exception:
            pass
    except Exception as exc:
        print(f"[WARN] tournament={tournament_id} navigation={str(exc)[:220]}")
    finally:
        page.close()

    if not captured["bracket"]:
        previous = existing.get(str(tournament_id))
        if previous:
            print(f"[KEEP] tournament={tournament_id} no new public bracket response")
            return previous
        print(f"[EMPTY] tournament={tournament_id} no public bracket")
        return None

    if not meta.get("title") and page_title:
        title = re.sub(r"\\s+-\\s+(Overview|Tournament|Matcherino).*?$", "", page_title, flags=re.I).strip()
        if title:
            meta = {**meta, "title": title}
    normalized = normalize_bracket(captured["bracket"], tournament_id, meta, captured["standings"])
    if not normalized:
        previous = existing.get(str(tournament_id))
        print(f"[WARN] tournament={tournament_id} bracket response empty")
        return previous

    # Não substitui dados previamente armazenados por uma resposta pública parcial.
    previous = existing.get(str(tournament_id), {})
    for key, value in previous.items():
        if normalized.get(key) in (None, "", [], {}):
            normalized[key] = value
    print("[OK] tournament={id} rounds={rounds} entrants={entrants} matches={matches} games={games}".format(
        id=tournament_id,
        rounds=normalized["counts"]["rounds"],
        entrants=normalized["counts"]["entrants"],
        matches=normalized["counts"]["matches"],
        games=normalized["counts"]["reported_games"],
    ))
    return normalized


def main():
    metadata = load_metadata()
    existing = old_catalog()
    ids = list(dict.fromkeys(list(metadata.keys()) + BACKFILL_IDS))[:MAX_TOURNAMENTS]
    result = dict(existing)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            for tournament_id in ids:
                imported = import_tournament(browser, tournament_id, metadata.get(tournament_id, {}), existing)
                if imported:
                    result[str(tournament_id)] = imported
        finally:
            browser.close()

    payload = {
        "version": 1,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "source": "Matcherino public tournament pages",
        "schema": "tournament -> rounds -> matches -> games",
        "coverage_note": "Somente campos devolvidos pelo carregamento público do Matcherino. Campos não publicados permanecem vazios; identificadores de autenticação e conta são removidos.",
        "total_tournaments": len(result),
        "tournaments": sorted(result.values(), key=lambda x: (x.get("start_at") or "", x.get("title") or ""), reverse=True),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(OUT)
    print(f"[FINAL] API brackets: {len(result)} torneios; {OUT.stat().st_size} bytes.")


if __name__ == "__main__":
    main()
