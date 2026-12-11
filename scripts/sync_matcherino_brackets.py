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
import requests

ROOT = Path(".")
EVENTS_FILE = ROOT / "api/matcherino_public.json"
CATALOG_FILE = ROOT / "api/matcherino_catalogs.json"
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


def normalize_player(member):
    if not isinstance(member, dict):
        return None
    info = member.get("participantInfo") if isinstance(member.get("participantInfo"), dict) else {}
    name = member.get("displayName") or info.get("displayName") or info.get("name") or ""
    tag = info.get("playerTag") or info.get("tag") or ""
    if not name and not tag:
        return None
    return {
        "name": str(name), "player_tag": str(tag),
        "avatar": str(member.get("avatar") or ""),
        "character": member.get("supercellCharacter"),
        "color": str(member.get("supercellBgcolor") or ""),
        "captain": bool(member.get("captain"))
    }


def team_members(entrant):
    team = entrant.get("team") if isinstance(entrant.get("team"), dict) else {}
    nested = team.get("team") if isinstance(team.get("team"), dict) else {}
    members = team.get("members") if isinstance(team.get("members"), list) else nested.get("members", [])
    return [x for x in (normalize_player(item) for item in (members or [])) if x]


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
        "players": team_members(entrant),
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


def brawler_name(value, catalogs):
    by_id = catalogs.get("brawlers_by_id", {})
    by_name = catalogs.get("brawlers_by_name", {})
    if isinstance(value, dict):
        identifier = value.get("id") or value.get("brawlerId")
        name = value.get("name") or value.get("brawlerName")
    else:
        identifier = value
        name = None
    found = by_id.get(str(identifier)) if identifier is not None else None
    if found:
        return {"id": found.get("id"), "name": found.get("name"), "image": found.get("image") or ""}
    if name:
        key = re.sub(r"[^a-z0-9]", "", str(name).lower())
        found = by_name.get(key, {})
        return {"id": found.get("id"), "name": str(name), "image": found.get("image") or ""}
    if identifier is not None:
        return {"id": identifier, "name": str(identifier), "image": ""}
    return safe_value(value)


def normalize_bans(values, catalogs):
    if not isinstance(values, list):
        values = [values] if values not in (None, "") else []
    return [brawler_name(x, catalogs) for x in values if x not in (None, "")]


def normalize_match(match, entrants, catalogs):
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
    has_winner = winner not in (None, 0, "0", "")
    score_confirmed = played_sides and team_a.get("score") is not None and team_b.get("score") is not None and has_winner
    completed = played_sides and (bool(reports) or score_confirmed or status in {"done", "completed", "finalized"})

    players = []
    names = match.get("populateBrawlerNames")
    if isinstance(names, dict):
        for player in names.values():
            if isinstance(player, dict) and (player.get("name") or player.get("playerTag")):
                players.append({
                    "name": player.get("name") or "",
                    "player_tag": player.get("playerTag") or "",
                    "name_color": player.get("nameColor") or "",
                })
    known_tags = {p.get("player_tag") for p in players if p.get("player_tag")}
    for side in (team_a, team_b):
        if side:
            for player in side.get("players") or []:
                tag = player.get("player_tag")
                if not tag or tag not in known_tags:
                    players.append(player)
                    if tag:
                        known_tags.add(tag)

    location_id = match.get("brawlStarsMatchLocationId")
    location = catalogs.get("locations", {}).get(str(location_id), {}) if location_id not in (None, 0, "0") else {}
    mode_name = location.get("mode_name") or ""
    mode_id = location.get("mode_id")
    if not mode_name and mode_id is not None:
        mode_name = (catalogs.get("modes_by_id", {}).get(str(mode_id)) or {}).get("name") or ""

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
            "team_a": normalize_bans(match.get("bannedBrawlersEntrantA") or [], catalogs),
            "team_b": normalize_bans(match.get("bannedBrawlersEntrantB") or [], catalogs),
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
        "brawl_stars_match_location_id": location_id,
        "map": location.get("name") or "",
        "mode": mode_name,
        "rounds_total": match.get("totalRounds"),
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


def normalize_bracket(payload, tournament_id, meta, standings_payload=None, bracket_id=None, catalogs=None):
    body = payload.get("body") if isinstance(payload, dict) else payload
    if not isinstance(body, list) or not body:
        return None
    bracket = next((x for x in body if isinstance(x, dict)), None)
    if not bracket:
        return None
    catalogs = catalogs or {}
    entrants = {}
    normalized_entrants = []
    for item in bracket.get("entrants") or []:
        normalized = normalize_entrant(item)
        if not normalized:
            continue
        if normalized.get("id") is not None:
            entrants[str(normalized["id"])] = normalized
        normalized_entrants.append(normalized)
    rounds = [{
        "id": item.get("id"),
        "number": item.get("roundNum"),
        "status": item.get("status"),
        "created_at": item.get("createdAt"),
        "status_at": item.get("statusAt"),
        "standings": safe_value(item.get("standings") or []),
    } for item in bracket.get("rounds") or [] if isinstance(item, dict)]
    rounds.sort(key=lambda x: (x.get("number") is None, x.get("number") or 0))
    matches = [
        normalized for normalized in
        (normalize_match(item, entrants, catalogs) for item in bracket.get("matches") or [])
        if normalized
    ]
    matches.sort(key=lambda x: (
        x.get("round_number") is None, x.get("round_number") or 0,
        x.get("match_number") is None, x.get("match_number") or 0,
    ))
    config = bracket.get("config") if isinstance(bracket.get("config"), dict) else {}
    game_config = config.get("gameConfig") if isinstance(config.get("gameConfig"), dict) else {}
    return {
        "id": str(tournament_id),
        "bracket_id": str(bracket_id or bracket.get("id") or ""),
        "bounty_id": bracket.get("bountyId"),
        "title": bracket.get("title") or meta.get("title") or ("Matcherino " + str(tournament_id)),
        "url": meta.get("url") or f"{BASE}/tournaments/{tournament_id}",
        "tier": meta.get("tier") or "",
        "region": meta.get("region") or "",
        "region_code": region_code(meta),
        "region_id": meta.get("region_id"),
        "status": bracket.get("status") or meta.get("status") or "",
        "phase": bracket.get("phase"),
        "start_at": meta.get("start_at") or meta.get("date") or bracket.get("startAt"),
        "end_at": meta.get("end_at") or "",
        "rules": meta.get("rules") or "",
        "description": meta.get("description") or "",
        "prize_pool": meta.get("prize_pool"),
        "prize_pool_label": meta.get("prize_pool_label") or "",
        "logo_url": meta.get("logo_url") or "",
        "published_at": bracket.get("publishedAt"),
        "published": bracket.get("published"),
        "bracket_kind": bracket.get("kind") or meta.get("bracket_kind") or "",
        "bracket_size": config.get("bracketSize") or meta.get("bracket_size"),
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
        "standings": normalize_standings(standings_payload) if standings_payload else [],
        "counts": {
            "rounds": len(rounds),
            "entrants": len(normalized_entrants),
            "matches": len(matches),
            "played_matches": sum(1 for m in matches if not m.get("is_bye")),
            "completed_matches": sum(1 for m in matches if m.get("is_completed")),
            "bye_matches": sum(1 for m in matches if m.get("is_bye")),
            "scheduled_matches": sum(1 for m in matches if str(m.get("status") or "").lower() in {"waiting", "pending", "ready"}),
            "reported_games": sum(len(m.get("games") or []) for m in matches if not m.get("is_bye")),
            "bans": sum(len(m.get("bans", {}).get(side, [])) for m in matches for side in ("team_a", "team_b")),
        },
        "source": "matcherino_public_bracket_api",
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


def load_catalog_maps():
    raw = read_json(CATALOG_FILE, {})
    return {
        "locations": {str(x.get("id")): x for x in raw.get("locations", []) if x.get("id") is not None},
        "modes_by_id": {str(x.get("id")): x for x in raw.get("modes", []) if x.get("id") is not None},
        "brawlers_by_id": {str(x.get("id")): x for x in raw.get("brawlers", []) if x.get("id") is not None},
        "brawlers_by_name": {
            re.sub(r"[^a-z0-9]", "", str(x.get("name", "")).lower()): x
            for x in raw.get("brawlers", []) if x.get("name")
        },
    }


def request_json(session, path, params=None):
    last_error = None
    for attempt in range(3):
        try:
            response = session.get(BASE + "/__api" + path, params=params or {}, timeout=TIMEOUT)
            if response.status_code == 429 or response.status_code >= 500:
                raise requests.HTTPError(f"HTTP {response.status_code} em {path}")
            response.raise_for_status()
            payload = response.json()
            api_status = int(payload.get("status", 200) or 200) if isinstance(payload, dict) else 200
            if api_status >= 400:
                raise requests.HTTPError(f"Matcherino status {api_status} em {path}")
            return payload.get("body") if isinstance(payload, dict) and "body" in payload else payload
        except Exception as error:
            last_error = error
            time.sleep(0.35 * (attempt + 1))
    raise RuntimeError(f"{path}: {last_error}")


def import_bracket(session, tournament, bracket_id, catalogs):
    payload = request_json(session, "/brackets", {
        "bountyId": tournament.get("id"),
        "id": bracket_id,
        "isAdmin": "false",
    })
    normalized = normalize_bracket(payload, tournament.get("id"), tournament, None, bracket_id, catalogs)
    if normalized:
        counts = normalized["counts"]
        print(f"[OK] {tournament.get('id')} | {region_code(tournament)} | bracket={bracket_id} | rounds={counts['rounds']} | matches={counts['played_matches']} | games={counts['reported_games']} | bans={counts['bans']}")
    return normalized


def main():
    metadata = load_metadata()
    existing = old_catalog()
    catalogs = load_catalog_maps()
    active = [x for x in metadata.values() if x.get("bracket_ids")]
    active.sort(key=lambda x: (x.get("status") != "in-progress", x.get("start_at") or ""))
    tasks = [(event, str(bracket_id)) for event in active[:MAX_EVENTS] for bracket_id in (event.get("bracket_ids") or [])]

    known_events = {str(event.get("id")) for event, _ in tasks}
    for event_id, previous in existing.items():
        if event_id in known_events:
            continue
        event = metadata.get(event_id) or previous
        bracket_ids = event.get("bracket_ids") or [
            str(x.get("bracket_id")) for x in (previous.get("brackets") or []) if x.get("bracket_id")
        ]
        for bracket_id in bracket_ids:
            if bracket_id:
                tasks.append((event, str(bracket_id)))

    def worker(task):
        event, bracket_id = task
        session = requests.Session()
        session.headers.update(HEADERS)
        try:
            return event, bracket_id, import_bracket(session, event, bracket_id, catalogs), None
        except Exception as exc:
            return event, bracket_id, None, str(exc)

    result = dict(existing)
    updated_ids = set()
    errors = 0
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = [pool.submit(worker, task) for task in tasks]
        for future in as_completed(futures):
            event, bracket_id, normalized, error = future.result()
            event_id = str(event.get("id"))
            if error or not normalized:
                errors += 1
                print(f"[WARN] {event_id}/{bracket_id}: {error or 'bracket vazio'}")
                continue
            previous = result.get(event_id, {})
            brackets = list(previous.get("brackets") or [])
            old_bracket = next((x for x in brackets if str(x.get("bracket_id")) == bracket_id), {})
            replacement = {**old_bracket, **normalized}
            brackets = [x for x in brackets if str(x.get("bracket_id")) != bracket_id] + [replacement]
            brackets.sort(key=lambda x: str(x.get("bracket_id")))
            primary = brackets[0]
            counts = {
                "brackets": len(brackets),
                "rounds": sum((x.get("counts") or {}).get("rounds", 0) for x in brackets),
                "entrants": max([(x.get("counts") or {}).get("entrants", 0) for x in brackets] or [0]),
                "matches": sum((x.get("counts") or {}).get("matches", 0) for x in brackets),
                "played_matches": sum((x.get("counts") or {}).get("played_matches", 0) for x in brackets),
                "completed_matches": sum((x.get("counts") or {}).get("completed_matches", 0) for x in brackets),
                "bye_matches": sum((x.get("counts") or {}).get("bye_matches", 0) for x in brackets),
                "reported_games": sum((x.get("counts") or {}).get("reported_games", 0) for x in brackets),
                "bans": sum((x.get("counts") or {}).get("bans", 0) for x in brackets),
            }
            result[event_id] = {
                **previous, **event,
                "region_code": region_code(event),
                "brackets": brackets,
                "rounds": primary.get("rounds") or [],
                "matches": primary.get("matches") or [],
                "entrants": primary.get("entrants") or [],
                "standings": primary.get("standings") or [],
                "counts": counts,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            updated_ids.add(event_id)

    bans = []
    for event_id, tournament in result.items():
        code = tournament.get("region_code") or region_code(tournament)
        for bracket in tournament.get("brackets") or []:
            for match in bracket.get("matches") or []:
                if match.get("is_bye"):
                    continue
                match_key = "mtcr_" + str(event_id) + "_" + str(bracket.get("bracket_id")) + "_" + str(match.get("id"))
                date_value = match.get("created_at") or tournament.get("start_at") or ""
                for side_key in ("team_a", "team_b"):
                    side = match.get(side_key) or {}
                    team = side.get("team") or {}
                    for banned in (match.get("bans") or {}).get(side_key, []):
                        if not isinstance(banned, dict) or not banned.get("name"):
                            continue
                        bans.append({
                            "id_partida": match_key,
                            "regiao": code,
                            "mapa": match.get("map") or "",
                            "modo": match.get("mode") or "",
                            "id_time": str(side.get("team_id") or side.get("entrant_id") or ""),
                            "nome_time": str(side.get("name") or team.get("name") or ""),
                            "brawler_banido": str(banned.get("name")),
                            "data_adicao": date_value,
                            "tipo": "matcherino",
                            "event_id": str(event_id),
                            "match_id": str(match.get("id")),
                        })

    region_counts = {key: sum(1 for x in result.values() if region_code(x) == key) for key in REGIONS}
    output = {
        "version": 2,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "source": "Matcherino public tournament API",
        "schema": "tournament -> brackets -> rounds -> matches -> games",
        "coverage_note": "Somente campos públicos devolvidos pelo Matcherino. Identificadores de autenticação e conta são removidos.",
        "total_tournaments": len(result),
        "current_cycle_updated": len(updated_ids),
        "region_counts": region_counts,
        "errors": errors,
        "tournaments": sorted(result.values(), key=lambda x: (x.get("start_at") or "", x.get("title") or ""), reverse=True),
        "bans": bans,
        "total_bans": len(bans),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(OUT)
    print("[MATCHERINO BRACKETS] " + " | ".join(f"{key}={region_counts[key]}" for key in REGIONS))
    print(f"[MATCHERINO BRACKETS] updated={len(updated_ids)} bans={len(bans)} errors={errors}")


if __name__ == "__main__":
    main()


if __name__ == "__main__":
    main()
