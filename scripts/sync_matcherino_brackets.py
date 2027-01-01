#!/usr/bin/env python3
"""Sincroniza brackets públicos Matcherino para a API estática do BSCinfos.

Somente endpoints GET públicos; sem login, cookies, tokens ou autenticação.
O JSON remove campos internos de conta e preserva partidas em caso de falha
temporária de uma leitura.
"""
from __future__ import annotations

import html
import json
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

import requests

BASE = "https://matcherino.com"
API = BASE + "/__api"
EVENTS_FILE = Path("data/api/matcherino_public.json")
CATALOG_FILE = Path("data/api/matcherino_catalogs.json")
OUT = Path("data/api/matcherino_brackets.json")
BANS_OUT = Path("data/api/matcherino_bracket_bans.json")
PLAYER_STATS_OUT = Path("data/api/matcherino_player_stats.json")
MAP_BRAWLER_STATS_OUT = Path("data/api/matcherino_map_brawler_stats.json")
MAP_BANS_OUT = Path("data/api/matcherino_map_bans.json")
TEAM_BANS_OUT = Path("data/api/matcherino_team_bans.json")
DETAIL_DIR = Path("data/api/matcherino_bracket_details")
MAX_EVENTS = 220
ACTIVE_STATUSES = "ready,in-progress"
CLOSED_RECENT_LIMIT = 100
EVENT_PAGE_SIZE = 100
SUMMARY_FILE = Path("/tmp/matcherino-region-summary.md")
REGION_COUNTS_FILE = Path("data/api/matcherino_region_counts.json")
TAGS_OUT = Path("data/api/matcherino_tournament_tags.json")
TIMEOUT = 22
REGIONS = ("SA", "EMEA", "NA", "EA", "CN")
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "Origin": BASE,
    "Referer": BASE + "/supercell?gameId=122",
}
PRIVATE_KEYS = {
    "authid", "userid", "user_id", "email", "password", "token",
    "accesstoken", "refreshtoken", "authorization", "cookie",
    "chatroomid", "createdby", "updatedby", "socialmediaidentifier",
    "socials", "ipaddress", "phone", "address", "accountid", "account_id",
}


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def read_json(path, fallback):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return fallback


def safe_value(value, depth=0):
    # Brackets -> partidas -> games -> teams -> jogadores -> estatísticas
    # ultrapassam 9 níveis. O limite maior evita truncar os dados públicos
    # mantendo a proteção contra estruturas recursivas ou anormalmente profundas.
    if depth > 24:
        return None
    if isinstance(value, dict):
        result = {}
        for key, child in value.items():
            normalized = re.sub(r"[^a-z0-9_]", "", str(key).lower())
            if normalized in PRIVATE_KEYS or normalized == "participantinfo":
                continue
            cleaned = safe_value(child, depth + 1)
            if cleaned is not None:
                result[str(key)] = cleaned
        return result
    if isinstance(value, list):
        return [x for x in (safe_value(v, depth + 1) for v in value) if x is not None][:1200]
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    return None


def parse_json_value(value):
    if isinstance(value, str):
        raw = value.strip()
        if raw.startswith("{") or raw.startswith("["):
            try:
                return safe_value(json.loads(raw))
            except (ValueError, TypeError):
                return value
    return safe_value(value)

def as_dict(value):
    """Converte estruturas JSON em objeto sem deixar strings quebrarem o leitor."""
    parsed = parse_json_value(value)
    return parsed if isinstance(parsed, dict) else {}


def dict_records(value):
    """Itera somente registros-objeto; também aceita JSON serializado e objeto único."""
    parsed = parse_json_value(value)
    if isinstance(parsed, dict):
        return [parsed]
    if isinstance(parsed, list):
        return [item for item in parsed if isinstance(item, dict)]
    return []


def region_code(event, catalog=None):
    """Mapeia os IDs oficiais de servidor Matcherino para as cinco regiões BSCinfos."""
    event = event or {}
    catalog = catalog or {}
    region_id = event.get("region_id") or event.get("gameRegionId")
    region_entry = (catalog.get("regions") or {}).get(str(region_id), {})
    server_name = str(region_entry.get("name") or event.get("region") or "").strip().upper()
    title = str(event.get("title") or "").upper()
    country = str(event.get("country") or event.get("country_code") or "").strip().upper()
    meta = event.get("meta") if isinstance(event.get("meta"), dict) else {}
    zone = str(event.get("timezone") or meta.get("zone") or "").strip()

    # China só é identificada quando o evento ou o catálogo diz explicitamente CN/China.
    if (server_name.startswith(("CN/", "CHINA/")) or server_name in {"CN", "CHINA"}
            or country in {"CN", "CHN", "CHINA", "MAINLAND CHINA"}
            or re.search(r"(?<![A-Z0-9])CN(?![A-Z0-9])", title)
            or "MAINLAND CHINA" in title):
        return "CN"

    prefix = server_name.split("/", 1)[0]
    if prefix == "SA":
        return "SA"
    if prefix == "NA":
        return "NA"
    if prefix in {"EU", "ME", "EMEA"}:
        return "EMEA"
    if prefix in {"AP", "EA", "ASIA"}:
        return "EA"

    # Títulos e campos livres podem identificar torneios de regiões antigas sem ID no catálogo.
    if re.search(r"(?<![A-Z0-9])SA(?![A-Z0-9])|SOUTH AMERICA", title):
        return "SA"
    if re.search(r"(?<![A-Z0-9])NA(?![A-Z0-9])|NORTH AMERICA", title):
        return "NA"
    if re.search(r"(?<![A-Z0-9])EMEA(?![A-Z0-9])|EUROPE|MIDDLE EAST|AFRICA", title):
        return "EMEA"
    if re.search(r"(?<![A-Z0-9])EA(?![A-Z0-9])|APAC|ASIA", title):
        return "EA"

    # Fallback pelo fuso horário, sem transformar todo ID desconhecido em EMEA.
    zone_lower = zone.lower()
    if zone_lower.startswith(("europe/", "africa/")):
        return "EMEA"
    if zone_lower.startswith("asia/"):
        if any(token in zone_lower for token in ("shanghai", "chongqing", "urumqi", "beijing")):
            return "CN"
        return "EA"
    if zone_lower.startswith("america/"):
        if any(token in zone_lower for token in (
            "argentina", "sao_paulo", "santiago", "lima", "bogota",
            "montevideo", "buenos_aires", "fortaleza", "maceio", "recife"
        )):
            return "SA"
        return "NA"
    return "ALL"

def request_json(session, path, params=None):
    last_error = None
    for attempt in range(4):
        try:
            response = session.get(API + path, params=params or {}, timeout=TIMEOUT)
            if response.status_code == 429 or response.status_code >= 500:
                raise requests.HTTPError(f"HTTP {response.status_code} em {path}")
            response.raise_for_status()
            payload = response.json()
            status = int(payload.get("status", 200) or 200) if isinstance(payload, dict) else 200
            if status >= 400:
                raise requests.HTTPError(f"Matcherino status {status} em {path}")
            return payload.get("body") if isinstance(payload, dict) and "body" in payload else payload
        except Exception as error:
            last_error = error
            time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"{path}: {last_error}")


def catalogs():
    raw = read_json(CATALOG_FILE, {})
    return {
        "locations": {str(x.get("id")): x for x in raw.get("locations", []) if x.get("id") is not None},
        "modes": {str(x.get("id")): x for x in raw.get("modes", []) if x.get("id") is not None},
        "brawlers": {str(x.get("id")): x for x in raw.get("brawlers", []) if x.get("id") is not None},
        "regions": {str(x.get("id")): x for x in raw.get("regions", []) if x.get("id") is not None},
        "brawlers_by_name": {
            re.sub(r"[^a-z0-9]", "", str(x.get("name", "")).lower()): x
            for x in raw.get("brawlers", []) if x.get("name")
        },
    }

def brawler(value, catalog):
    identifier = value
    name = None
    if isinstance(value, dict):
        identifier = value.get("id") or value.get("brawlerId")
        name = value.get("name") or value.get("brawlerName")
    found = catalog["brawlers"].get(str(identifier)) if identifier is not None else None
    if found:
        return {"id": found.get("id"), "name": found.get("name") or "", "image": found.get("image") or ""}
    if name:
        found = catalog["brawlers_by_name"].get(re.sub(r"[^a-z0-9]", "", str(name).lower()), {})
        return {"id": found.get("id"), "name": str(name), "image": found.get("image") or ""}
    if identifier is not None:
        return {"id": identifier, "name": str(identifier), "image": ""}
    return safe_value(value)


def normalize_bans(values, catalog):
    if not isinstance(values, list):
        values = [values] if values not in (None, "") else []
    return [brawler(value, catalog) for value in values if value not in (None, "")]


def entrant_name(entrant):
    if not isinstance(entrant, dict):
        return ""
    team = entrant.get("team") if isinstance(entrant.get("team"), dict) else {}
    nested = team.get("team") if isinstance(team.get("team"), dict) else {}
    return str(team.get("name") or nested.get("name") or entrant.get("name") or "")


def public_players(entrant):
    team = entrant.get("team") if isinstance(entrant.get("team"), dict) else {}
    nested = team.get("team") if isinstance(team.get("team"), dict) else {}
    members = team.get("members") if isinstance(team.get("members"), list) else nested.get("members", [])
    result = []
    for member in members or []:
        if not isinstance(member, dict):
            continue
        info = member.get("participantInfo") if isinstance(member.get("participantInfo"), dict) else {}
        name = member.get("displayName") or info.get("displayName") or info.get("name") or ""
        tag = info.get("playerTag") or info.get("tag") or ""
        if not name and not tag:
            continue
        result.append({
            "name": str(name),
            "player_tag": str(tag),
            "avatar": str(member.get("avatar") or ""),
            "character": member.get("supercellCharacter"),
            "color": str(member.get("supercellBgcolor") or ""),
            "captain": bool(member.get("captain")),
        })
    return result


def html_to_text(value, limit=5000):
    raw = str(value or "")
    raw = re.sub(r"(?is)<(script|style).*?>.*?</\\1>", " ", raw)
    raw = re.sub(r"(?i)</(p|div|li|h[1-6]|br|tr)>", " ", raw)
    raw = re.sub(r"<[^>]+>", " ", raw)
    return re.sub(r"\\s+", " ", html.unescape(raw)).strip()[:limit]


def _positive_reward_amount(*values):
    for value in values:
        try:
            amount = float(value)
            if amount > 0:
                return amount
        except (TypeError, ValueError):
            continue
    return 0


def event_has_reward(event):
    event = dict(event or {})
    meta = event.get("meta") if isinstance(event.get("meta"), dict) else {}
    amount = _positive_reward_amount(
        event.get("totalGoldRewardPayout"), event.get("totalCashRewardPayout"),
        event.get("prizePool"), event.get("prize_pool"),
        meta.get("totalGoldRewardPayout"), meta.get("totalCashRewardPayout"),
        meta.get("prizePool"), meta.get("prize_pool"),
        event.get("prize_pool_balance"), event.get("balance"),
    )
    if amount > 0:
        return True
    label = str(
        meta.get("prizePoolLabel") or event.get("prizePoolLabel") or
        event.get("prize_pool_label") or meta.get("rewardLabel") or
        event.get("rewardLabel") or ""
    ).strip()
    if label:
        return True
    reward_fields = (
        event.get("rewards"), event.get("reward"), event.get("rewardDescription"),
        event.get("reward_description"), event.get("pinReward"), event.get("pin_reward"),
        meta.get("rewards"), meta.get("reward"), meta.get("rewardDescription"),
        meta.get("reward_description"), meta.get("pinReward"), meta.get("pin_reward"),
    )
    return any(
        (isinstance(value, (list, dict)) and bool(value)) or
        (isinstance(value, str) and bool(value.strip()))
        for value in reward_fields
    )


def event_is_stats_eligible(event):
    event = dict(event or {})
    tier = str(event.get("tier") or event.get("supercellTier") or "").strip().lower()
    if tier in ("silver", "gold", "prata", "ouro"):
        return True
    return bool(event.get("has_reward")) or event_has_reward(event)


def normalize_event(raw, catalog):
    event = dict(raw or {})
    region_id = event.get("gameRegionId")
    region_entry = (catalog.get("regions") or {}).get(str(region_id), {})
    meta = event.get("meta") if isinstance(event.get("meta"), dict) else {}
    code = region_code({
        "id": event.get("id"),
        "title": event.get("title"),
        "region_id": region_id,
        "region": region_entry.get("name") or "",
        "country": event.get("country"),
        "timezone": meta.get("zone"),
        "meta": meta,
    }, catalog)
    rules_html = str(event.get("rules") or "")
    description_html = str(event.get("description") or "")
    prize_label = str(
        meta.get("prizePoolLabel") or event.get("prizePoolLabel") or
        event.get("prize_pool_label") or meta.get("rewardLabel") or ""
    ).strip()
    gold_reward = (
        event.get("totalGoldRewardPayout") or event.get("totalCashRewardPayout") or
        event.get("prizePool") or event.get("prize_pool") or
        meta.get("totalGoldRewardPayout") or meta.get("totalCashRewardPayout") or
        meta.get("prizePool") or meta.get("prize_pool")
    )
    total_balance = event.get("totalBalance")
    balance = event.get("balance")
    tier_value = str(
        event.get("supercellTier") or event.get("tier") or
        meta.get("supercellTier") or meta.get("tier") or ""
    ).strip()
    has_reward = event_has_reward(event)
    logo = event.get("heroImg") or event.get("thumbnailImg") or meta.get("backgroundImg") or ""
    region_name = region_entry.get("name") or ("China (CN)" if code == "CN" else "Região não identificada")
    bracket_ids = event.get("bracketIds") or []
    if not isinstance(bracket_ids, list):
        bracket_ids = [bracket_ids] if bracket_ids else []
    start_at = event.get("startAt") or ""
    end_at = event.get("endAt") or ""
    result = {
        "id": str(event.get("id") or ""),
        "title": str(event.get("title") or "Torneio Matcherino"),
        "tier": tier_value,
        "has_reward": has_reward,
        "rewards": safe_value(event.get("rewards") or event.get("reward") or meta.get("rewards") or meta.get("reward") or []),
        "status": str(event.get("status") or ""),
        "game_id": event.get("gameId"),
        "region_id": region_id,
        "region": region_name,
        "region_code": code,
        "date": start_at,
        "start_at": start_at,
        "end_at": end_at,
        "finalized_at": event.get("finalizedAt") or "",
        "timezone": str(meta.get("zone") or event.get("timezone") or ""),
        "format": str(event.get("kind") or event.get("bracketKind") or "tournament"),
        "rules": html_to_text(rules_html, 12000),
        "rules_html": rules_html[:30000],
        "description": html_to_text(description_html, 12000),
        "description_html": description_html[:30000],
        "prize_pool": gold_reward,
        "prize_pool_label": prize_label,
        "has_reward": has_reward,
        "prize_pool_balance": total_balance,
        "balance": balance,
        "currency": "Gold / Matcherino" if gold_reward not in (None, "", 0, "0") else "",
        "logo_url": str(event.get("heroImg") or ""),
        "thumbnail_url": str(event.get("thumbnailImg") or ""),
        "background_url": str(meta.get("backgroundImg") or ""),
        "url": f"{BASE}/tournaments/{event.get('id')}",
        "bracket_ids": [str(value) for value in bracket_ids if value not in (None, "")],
        "bracket_kind": str(event.get("bracketKind") or ""),
        "bracket_status": str(event.get("bracketStatus") or ""),
        "bracket_size": event.get("bracketSize") or 0,
        "bracket_entrants": event.get("bracketEntrants") or 0,
        "has_bracket": bool(bracket_ids),
        "event_socials": safe_value(meta.get("eventSocials") or {}),
        "country": event.get("country") or "",
        "city": event.get("city") or "",
        "last_seen": now_iso(),
        "source": "matcherino_public_events_api",
    }
    return result


def fetch_event_page(session, page, status, catalog, sort="startAt,desc"):
    payload = request_json(session, "/events/search", {
        "game": "122",
        "page": page,
        "pageSize": EVENT_PAGE_SIZE,
        "sort": sort,
        "type": "tournament",
        "status": status,
    })
    if not isinstance(payload, dict):
        return [], 0, 0
    contents = payload.get("contents") or []
    events = [normalize_event(item, catalog) for item in contents if isinstance(item, dict)]
    events = [item for item in events if item.get("id")]
    return events, int(payload.get("pageCount") or 1), int(payload.get("itemCount") or len(events))


def fetch_discovered_events(session, catalog):
    """Busca todos os ativos em todas as regiões e a primeira página dos fechados recentes."""
    discovered = {}
    counts = {
        "active": {"total": 0, "pages": 0, "regions": {region: 0 for region in REGIONS}, "ALL": 0},
        "closed_recent": {"total": 0, "pages": 0, "regions": {region: 0 for region in REGIONS}, "ALL": 0},
    }

    for category, status, sort, max_pages in (
        ("active", ACTIVE_STATUSES, "startAt,desc", 5),
        ("closed_recent", "closed", "startAt,desc", 1),
    ):
        first, page_count, item_count = fetch_event_page(session, 0, status, catalog, sort)
        pages_to_read = min(max(1, page_count), max_pages)
        pages = [first]
        for page in range(1, pages_to_read):
            events, _, _ = fetch_event_page(session, page, status, catalog, sort)
            pages.append(events)
        flat = [event for page_events in pages for event in page_events]
        counts[category]["total"] = item_count
        counts[category]["pages"] = pages_to_read
        counts[category]["fetched"] = len(flat)
        for event in flat:
            code = event.get("region_code") or "ALL"
            counts[category]["regions"][code] = counts[category]["regions"].get(code, 0) + 1
            if code == "ALL":
                counts[category]["ALL"] += 1
            discovered[str(event["id"])] = event

    # Mantém a leitura ativa prioritária; eventos fechados complementam o arquivo recente.
    # A lista "active" já foi carregada acima; usa status para ordenar.
    events = list(discovered.values())
    events.sort(key=lambda item: (
        0 if item.get("status") == "in-progress" else
        1 if item.get("status") == "ready" else 2,
        str(item.get("start_at") or "")
    ))
    return events, counts


def write_region_summary(counts, result, updated_count, errors, bans_count, catalog=None):
    catalog = catalog or {}
    cycle_active = counts["active"]["regions"]
    cycle_closed = counts["closed_recent"]["regions"]
    stored = {
        region: sum(1 for item in result.values()
                    if region_code(item, catalog) == region and item.get("brackets"))
        for region in REGIONS
    }
    lines = [
        "## Matcherino · Brawl Stars",
        "",
        f"Eventos ativos encontrados na busca: **{counts['active']['total']}** · páginas lidas: **{counts['active']['pages']}** · registros carregados: **{counts['active'].get('fetched', 0)}**",
        f"Eventos encerrados recentes: **{counts['closed_recent']['total']}** no catálogo · páginas lidas: **{counts['closed_recent']['pages']}** · registros carregados: **{counts['closed_recent'].get('fetched', 0)}**",
        "",
        "| Região | Ativos encontrados | Encerrados recentes | Torneios com bracket salvo |",
        "|---|---:|---:|---:|",
    ]
    for region in REGIONS:
        lines.append(
            f"| {region} | {cycle_active.get(region, 0)} | {cycle_closed.get(region, 0)} | {stored.get(region, 0)} |"
        )
    lines.extend([
        f"| Outros/não identificados | {cycle_active.get('ALL', 0)} | {cycle_closed.get('ALL', 0)} | {sum(1 for item in result.values() if region_code(item, catalog) == 'ALL' and item.get('brackets'))} |",
        "",
        f"Atualizados neste ciclo: **{updated_count}** · falhas de leitura de bracket: **{errors}** · bans estruturados: **{bans_count}**",
    ])
    content = "\n".join(lines) + "\n"
    SUMMARY_FILE.parent.mkdir(parents=True, exist_ok=True)
    SUMMARY_FILE.write_text(content, encoding="utf-8")
    summary_path = Path(os.environ["GITHUB_STEP_SUMMARY"]) if os.environ.get("GITHUB_STEP_SUMMARY") else None
    if summary_path:
        with summary_path.open("a", encoding="utf-8") as handle:
            handle.write(content)
    print("[MATCHERINO][REGIAO] " + " | ".join(
        f"{region}={cycle_active.get(region, 0)}" for region in (*REGIONS, "ALL")
    ))


def normalize_entrant(entrant):
    if not isinstance(entrant, dict):
        return None
    team = entrant.get("team") if isinstance(entrant.get("team"), dict) else {}
    nested = team.get("team") if isinstance(team.get("team"), dict) else {}

    # Matcherino usa nomes diferentes para o logo dependendo da versão da
    # resposta pública. Preservamos os campos de imagem conhecidos para que a
    # interface consiga mostrar o emblema do time em cada confronto.
    image_keys = ("avatar", "avatarUrl", "avatar_url", "logo", "logoUrl",
                  "logo_url", "image", "imageUrl", "image_url", "picture")
    team_image = next((source.get(key) for source in (team, nested, entrant)
                       for key in image_keys if source.get(key)), "")
    team_id = entrant.get("teamId") or team.get("id") or nested.get("id")
    return {
        "id": entrant.get("id"),
        "team_id": team_id,
        "name": entrant_name(entrant),
        "seed": entrant.get("seed"),
        "status": entrant.get("status"),
        "placement": entrant.get("placement"),
        "scores": safe_value(entrant.get("scores") or {}),
        "team": {
            "id": team.get("id") or nested.get("id"),
            "name": team.get("name") or nested.get("name") or entrant_name(entrant),
            "avatar": team_image,
            "logo": next((source.get(key) for source in (team, nested, entrant)
                          for key in ("logo", "logoUrl", "logo_url") if source.get(key)), ""),
            "image": next((source.get(key) for source in (team, nested, entrant)
                           for key in ("image", "imageUrl", "image_url") if source.get(key)), ""),
        },
        "avatar": team_image,
        "players": public_players(entrant),
    }


def resolve_entrant(reference, entrants):
    if not isinstance(reference, dict):
        return None
    identifier = reference.get("entrantId")
    entrant = entrants.get(str(identifier), {})
    return {
        "entrant_id": identifier,
        "name": entrant.get("name") or "",
        "team_id": entrant.get("team_id"),
        "team": entrant.get("team") or {},
        "players": entrant.get("players") or [],
        "score": reference.get("score"),
        "ready_at": reference.get("readyAt"),
    }


def normalize_game(report):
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

def game_has_player_stats(game):
    """True quando o relatório público inclui métricas individuais úteis (K/D/DPS)."""
    properties = game.get("properties") if isinstance(game, dict) else {}
    properties = properties if isinstance(properties, dict) else {}
    for team in properties.get("teams") or []:
        if not isinstance(team, dict):
            continue
        for player in team.get("players") or []:
            if not isinstance(player, dict):
                continue
            stats = player.get("statistics") or player.get("stats") or {}
            brawler_info = player.get("brawler") if isinstance(player.get("brawler"), dict) else {}
            def has_named_choice(value):
                if isinstance(value, dict):
                    value = value.get("name") or value.get("label") or value.get("value")
                return str(value or "").strip() not in ("", "0", "—", "-")
            has_loadout = any((
                has_named_choice(player.get("gadget") or brawler_info.get("gadget")),
                has_named_choice(player.get("starPower") or player.get("star_power") or brawler_info.get("starPower") or brawler_info.get("star_power")),
                has_named_choice(player.get("hypercharge") or brawler_info.get("hypercharge")),
            ))
            if (isinstance(stats, dict) and any(
                stats.get(key) is not None
                for key in (
                    "kills", "deaths", "dps", "damagePerSecond", "damageDealt",
                    "damageReceived", "healingDone", "gemGrabGemsCollected",
                    "gemsCollected", "totalDamageToSafe", "damageToSafe",
                    "hotZoneInsideZonePercentage", "zoneControlPercentage",
                    "hot_zone_inside_zone_percentage",
                )
            )) or has_loadout:
                return True
    return False


def match_has_player_stats(match):
    return any(game_has_player_stats(game) for game in (match.get("games") or []))


def normalize_match(match, entrants, catalog):
    if not isinstance(match, dict):
        return None
    team_a = resolve_entrant(match.get("entrantA"), entrants)
    team_b = resolve_entrant(match.get("entrantB"), entrants)
    winner = safe_value(match.get("winner"))
    name_a = team_a.get("name") if team_a else ""
    name_b = team_b.get("name") if team_b else ""
    winner_name = ""
    if team_a and str(winner) == str(team_a.get("entrant_id")):
        winner_name = name_a or ""
    elif team_b and str(winner) == str(team_b.get("entrant_id")):
        winner_name = name_b or ""

    reports = [normalize_game(x) for x in (match.get("reports") or [])]
    played_sides = bool(name_a and name_b)
    status = str(match.get("status") or "").lower()
    has_winner = winner not in (None, 0, "0", "")
    score_confirmed = bool(
        played_sides and team_a.get("score") is not None and
        team_b.get("score") is not None and has_winner
    )
    completed = played_sides and (
        bool(reports) or score_confirmed or status in {"done", "completed", "finalized"}
    )

    players = []
    names = match.get("populateBrawlerNames")
    if isinstance(names, dict):
        for item in names.values():
            if isinstance(item, dict) and (item.get("name") or item.get("playerTag")):
                players.append({
                    "name": item.get("name") or "",
                    "player_tag": item.get("playerTag") or "",
                    "name_color": item.get("nameColor") or "",
                })
    known_tags = {x.get("player_tag") for x in players if x.get("player_tag")}
    for side in (team_a, team_b):
        if side:
            for item in side.get("players") or []:
                tag = item.get("player_tag")
                if not tag or tag not in known_tags:
                    players.append(item)
                    if tag:
                        known_tags.add(tag)

    location_id = match.get("brawlStarsMatchLocationId")
    location = catalog["locations"].get(str(location_id), {}) if location_id not in (None, 0, "0") else {}
    report_location = {}
    for report in reports:
        properties = as_dict(report.get("properties"))
        candidate = as_dict(properties.get("location"))
        if candidate.get("name") or candidate.get("gameMode") or candidate.get("mode"):
            report_location = candidate
            break
    mode_id = location.get("mode_id")
    mode_name = (
        location.get("mode_name")
        or (catalog["modes"].get(str(mode_id), {}) or {}).get("name", "")
        or report_location.get("gameMode")
        or report_location.get("mode")
        or str(location.get("mode_id") or "")
    )
    map_name = location.get("name") or report_location.get("name") or ""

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
            "team_a": normalize_bans(match.get("bannedBrawlersEntrantA") or [], catalog),
            "team_b": normalize_bans(match.get("bannedBrawlersEntrantB") or [], catalog),
        },
        "picks": {
            "selected": parse_json_value(match.get("pickedBrawlers") or {}),
            "realtime": parse_json_value(match.get("pickedBrawlersRealtime") or {}),
            "phase_complete": bool(match.get("pickPhaseComplete")),
        },
        "players": players,
        "ban_phase_complete": bool(match.get("banPhaseComplete")),
        "brawl_stars_match_id": match.get("brawlStarsMatchId"),
        "brawl_stars_battle_region_id": match.get("brawlStarsBattleRegionId"),
        "brawl_stars_match_location_id": location_id,
        "map": map_name,
        "mode": mode_name,
        "rounds_total": match.get("totalRounds"),
    }


def normalize_bracket(payload, event, bracket_id, catalog):
    body = payload.get("body") if isinstance(payload, dict) else payload
    if not isinstance(body, list) or not body:
        return None
    raw = next((x for x in body if isinstance(x, dict)), None)
    if not raw:
        return None

    entrants = {}
    normalized_entrants = []
    for item in raw.get("entrants") or []:
        normalized = normalize_entrant(item)
        if normalized:
            normalized_entrants.append(normalized)
            if normalized.get("id") is not None:
                entrants[str(normalized["id"])] = normalized

    rounds = [{
        "id": x.get("id"),
        "number": x.get("roundNum"),
        "status": x.get("status"),
        "created_at": x.get("createdAt"),
        "status_at": x.get("statusAt"),
        "standings": safe_value(x.get("standings") or []),
    } for x in raw.get("rounds") or [] if isinstance(x, dict)]
    rounds.sort(key=lambda x: (x.get("number") is None, x.get("number") or 0))

    matches = [
        item for item in (normalize_match(x, entrants, catalog) for x in raw.get("matches") or [])
        if item
    ]
    matches.sort(key=lambda x: (
        x.get("round_number") is None, x.get("round_number") or 0,
        x.get("match_number") is None, x.get("match_number") or 0,
    ))

    config = raw.get("config") if isinstance(raw.get("config"), dict) else {}
    game_config = config.get("gameConfig") if isinstance(config.get("gameConfig"), dict) else {}
    return {
        "id": str(event.get("id")),
        "bracket_id": str(bracket_id),
        "bounty_id": raw.get("bountyId"),
        "title": raw.get("title") or event.get("title") or "Matcherino",
        "url": event.get("url") or f"{BASE}/tournaments/{event.get('id')}",
        "tier": event.get("tier") or "",
        "region": event.get("region") or "",
        "region_code": region_code(event, catalog),
        "region_id": event.get("region_id"),
        "status": raw.get("status") or event.get("status") or "",
        "phase": raw.get("phase"),
        "start_at": event.get("start_at") or event.get("date") or raw.get("startAt"),
        "end_at": event.get("end_at") or "",
        "rules": event.get("rules") or "",
        "rules_html": event.get("rules_html") or "",
        "description": event.get("description") or "",
        "prize_pool": event.get("prize_pool"),
        "prize_pool_label": event.get("prize_pool_label") or "",
        "logo_url": event.get("logo_url") or "",
        "published_at": raw.get("publishedAt"),
        "published": raw.get("published"),
        "bracket_kind": raw.get("kind") or event.get("bracket_kind") or "",
        "bracket_size": config.get("bracketSize") or event.get("bracket_size"),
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
        "standings": [],
        "counts": {
            "rounds": len(rounds),
            "entrants": len(normalized_entrants),
            "matches": len(matches),
            "played_matches": sum(1 for x in matches if x.get("is_completed")),
            "completed_matches": sum(1 for x in matches if x.get("is_completed")),
            "bye_matches": sum(1 for x in matches if x.get("is_bye")),
            "scheduled_matches": sum(1 for x in matches if not x.get("is_bye") and not x.get("is_completed")),
            "reported_games": sum(len(x.get("games") or []) for x in matches if not x.get("is_bye")),
            "player_stats": sum(
                1 for match in matches if not match.get("is_bye") and match_has_player_stats(match)
            ),
            "player_stats_games": sum(
                1 for match in matches if not match.get("is_bye")
                for game in (match.get("games") or []) if game_has_player_stats(game)
            ),
            "has_player_stats": any(match_has_player_stats(match) for match in matches),
            "bans": sum(len(x.get("bans", {}).get(side, [])) for x in matches for side in ("team_a", "team_b")),
        },
        "source": "matcherino_public_bracket_api",
        "updated_at": now_iso(),
    }




def main():
    session = requests.Session()
    session.headers.update(HEADERS)
    # A página pública inicial cria cookies de roteamento que o endpoint de eventos reutiliza.
    try:
        warm = session.get(BASE + "/supercell?gameId=122", timeout=TIMEOUT)
        print(f"[MATCHERINO][SESSION] aquecimento público HTTP {warm.status_code}")
    except Exception as warm_error:
        print(f"[MATCHERINO][SESSION] aquecimento não obrigatório: {warm_error}")

    # Atualiza o catálogo oficial de servidores do próprio Matcherino.
    raw_catalogs = read_json(CATALOG_FILE, {})
    try:
        region_rows = request_json(session, "/games/regions", {"gameId": "122"})
        if isinstance(region_rows, list) and region_rows:
            raw_catalogs["regions"] = region_rows
            CATALOG_FILE.parent.mkdir(parents=True, exist_ok=True)
            CATALOG_FILE.write_text(
                json.dumps(raw_catalogs, ensure_ascii=False, separators=(",", ":")) + "\n",
                encoding="utf-8"
            )
    except Exception as error:
        print(f"[MATCHERINO][REGIOES] Catálogo anterior preservado: {error}")
    catalog = catalogs()

    metadata_payload = read_json(EVENTS_FILE, {"events": []})
    metadata = {
        str(item.get("id")): item
        for item in metadata_payload.get("events", [])
        if item.get("id") is not None
    }

    # Busca eventos públicos de Brawl Stars em todas as regiões, sem filtrar Gold/Silver/Featured.
    try:
        discovered, cycle_counts = fetch_discovered_events(session, catalog)
    except Exception as search_error:
        # Uma falha HTTP temporária não apaga a base anterior nem impede atualização dos brackets já conhecidos.
        print(f"[MATCHERINO][BUSCA][WARN] Catálogo anterior será usado nesta execução: {search_error}")
        discovered = list(metadata.values())
        cycle_counts = {
            category: {"total": 0, "pages": 0, "fetched": 0,
                       "regions": {region: 0 for region in REGIONS}, "ALL": 0}
            for category in ("active", "closed_recent")
        }
    if not discovered:
        raise RuntimeError("Matcherino não retornou eventos e o catálogo anterior está vazio; publicação cancelada.")

    index_payload = read_json(OUT, {"tournaments": []})
    existing = {}
    for summary in index_payload.get("tournaments", []):
        event_id = str(summary.get("id") or "")
        if not event_id:
            continue
        detail_path = DETAIL_DIR / (event_id + ".json")
        existing[event_id] = read_json(detail_path, summary) if detail_path.exists() else summary

    # Mescla o catálogo novo ao arquivo histórico, preservando detalhes já gravados.
    for event in discovered:
        event_id = str(event["id"])
        previous = metadata.get(event_id, {})
        metadata[event_id] = {**previous, **event}

    result = dict(existing)
    for event_id, event in metadata.items():
        previous = result.get(event_id, {})
        merged = {**previous, **event}
        for key in ("brackets", "rounds", "matches", "entrants", "standings", "counts"):
            if merged.get(key) in (None, "", [], {}):
                merged[key] = previous.get(key) or ([] if key != "counts" else {})
        region_entry = (catalog.get("regions") or {}).get(str(event.get("region_id")), {})
        code = region_code(event, catalog)
        region_name = region_entry.get("name") or event.get("region") or (
            "China (CN)" if code == "CN" else code if code != "ALL" else "Região não identificada"
        )
        if region_name == "Região não identificada" and code != "ALL":
            region_name = code
        merged["region"] = region_name
        merged["region_code"] = region_code(event, catalog)
        merged["url"] = merged.get("url") or f"{BASE}/tournaments/{event_id}"
        result[event_id] = merged

    # Reprocessa os brackets dos eventos ativos e dos encerrados mais recentes.
    tasks = []
    cached_closed_skips = 0
    for event in discovered:
        event_id = str(event.get("id") or "")
        previous_detail = result.get(event_id, {})
        cached_brackets = dict_records(previous_detail.get("brackets"))
        for bracket_id in event.get("bracket_ids") or []:
            bracket_id = str(bracket_id)
            # Eventos fechados com partidas já completas não mudam; evite baixar
            # novamente o mesmo bracket a cada ciclo de 15 minutos.
            if str(event.get("status") or "").lower() == "closed":
                cached = next(
                    (item for item in cached_brackets
                     if str(item.get("bracket_id") or "") == bracket_id),
                    None,
                )
                cached_matches = dict_records(cached.get("matches")) if cached else []
                if cached_matches and all(
                    bool(match.get("is_bye")) or bool(match.get("is_completed"))
                    for match in cached_matches
                ):
                    cached_closed_skips += 1
                    continue
            tasks.append((event, bracket_id))
    tasks.sort(key=lambda pair: (
        0 if pair[0].get("status") == "in-progress" else
        1 if pair[0].get("status") == "ready" else 2,
        str(pair[0].get("start_at") or "")
    ))
    tasks = tasks[:MAX_EVENTS]

    def worker(task):
        event, bracket_id = task
        worker_session = requests.Session()
        worker_session.headers.update(HEADERS)
        try:
            payload = request_json(worker_session, "/brackets", {
                "bountyId": event.get("id"),
                "id": bracket_id,
                "isAdmin": "false",
            })
            return event, bracket_id, normalize_bracket(payload, event, bracket_id, catalog), None
        except Exception as error:
            return event, bracket_id, None, str(error)

    updated = set()
    errors = 0
    if cached_closed_skips:
        print(f"[MATCHERINO][CACHE] {cached_closed_skips} brackets fechados e completos ignorados.")
    with ThreadPoolExecutor(max_workers=8) as executor:
        futures = [executor.submit(worker, task) for task in tasks]
        for future in as_completed(futures):
            event, bracket_id, bracket, error = future.result()
            event_id = str(event.get("id"))
            if error or not bracket:
                errors += 1
                print(f"[MATCHERINO_BRACKET_WARN] {event_id}/{bracket_id}: {error or 'bracket vazio'}")
                continue

            previous = result.get(event_id, {})
            previous_brackets = list(previous.get("brackets") or [])
            old = next((item for item in previous_brackets if str(item.get("bracket_id")) == bracket_id), {})
            replacement = dict(old)
            replacement.update(bracket)
            brackets = [item for item in previous_brackets if str(item.get("bracket_id")) != bracket_id]
            brackets.append(replacement)
            brackets.sort(key=lambda item: str(item.get("bracket_id")))
            primary = brackets[0]
            counts = {
                "brackets": len(brackets),
                "rounds": sum((item.get("counts") or {}).get("rounds", 0) for item in brackets),
                "entrants": max([(item.get("counts") or {}).get("entrants", 0) for item in brackets] or [0]),
                "matches": sum((item.get("counts") or {}).get("matches", 0) for item in brackets),
                "played_matches": sum((item.get("counts") or {}).get("completed_matches", 0) for item in brackets),
                "completed_matches": sum((item.get("counts") or {}).get("completed_matches", 0) for item in brackets),
                "scheduled_matches": sum((item.get("counts") or {}).get("scheduled_matches", 0) for item in brackets),
                "bye_matches": sum((item.get("counts") or {}).get("bye_matches", 0) for item in brackets),
                "reported_games": sum((item.get("counts") or {}).get("reported_games", 0) for item in brackets),
                "player_stats": sum((item.get("counts") or {}).get("player_stats", 0) for item in brackets),
                "player_stats_games": sum((item.get("counts") or {}).get("player_stats_games", 0) for item in brackets),
                "has_player_stats": any((item.get("counts") or {}).get("has_player_stats", False) for item in brackets),
                "bans": sum((item.get("counts") or {}).get("bans", 0) for item in brackets),
            }
            result[event_id] = {
                **previous, **event,
                "region_code": region_code(event, catalog),
                "brackets": brackets,
                "rounds": primary.get("rounds") or [],
                "matches": primary.get("matches") or [],
                "entrants": primary.get("entrants") or [],
                "standings": primary.get("standings") or [],
                "counts": counts,
                "updated_at": now_iso(),
            }
            updated.add(event_id)
            print(
                f"[MATCHERINO_BRACKET] {event_id} | {region_code(event, catalog)} | "
                f"R={counts['rounds']} | M={counts['played_matches']} | "
                f"Agendadas={counts['scheduled_matches']} | Games={counts['reported_games']} | B={counts['bans']}"
            )

    bans = []
    match_index = []
    player_stats = []
    map_picks = []
    map_bans = []
    for event_id, tournament in result.items():
        if not isinstance(tournament, dict):
            continue
        code = region_code(tournament, catalog)
        for bracket in dict_records(tournament.get("brackets")):
            for match in dict_records(bracket.get("matches")):
                if match.get("is_bye"):
                    continue
                match_key = "mtcr_" + str(event_id) + "_" + str(bracket.get("bracket_id")) + "_" + str(match.get("id"))
                date_value = match.get("created_at") or tournament.get("start_at") or ""
                match_team_a = as_dict(match.get("team_a"))
                match_team_b = as_dict(match.get("team_b"))
                match_winner_id = str(match.get("winner") or "")
                match_winner_name = str(match.get("winner_name") or "")
                match_team_a_entrant = str(match_team_a.get("entrant_id") or "")
                match_team_b_entrant = str(match_team_b.get("entrant_id") or "")
                if match.get("is_completed"):
                    match_index.append({
                        "id_partida": match_key,
                        "event_id": str(event_id),
                        "bracket_id": str(bracket.get("bracket_id")),
                        "match_id": str(match.get("id")),
                        "regiao": code,
                        "mapa": match.get("map") or "",
                        "modo": match.get("mode") or "",
                        "data_adicao": date_value,
                        "tipo": "matcherino",
                        "status": match.get("status") or "",
                        "is_completed": True,
                        "winner": match_winner_id,
                        "winner_name": match_winner_name,
                        "team_a_id": match_team_a_entrant,
                        "team_b_id": match_team_b_entrant,
                        "match_winning_score": match.get("match_winning_score"),
                        "match_set_winning_score": match.get("match_set_winning_score"),
                        "brawl_stars_match_id": match.get("brawl_stars_match_id") or "",
                    })

                # Relatórios públicos incluem estatísticas individuais reais.
                # O battlelog padrão não fornece K/D/DPS; estas métricas vêm
                # somente dos reports Matcherino, nunca de valores estimados fictícios.
                player_names = {}
                for roster_player in dict_records(match.get("players")):
                    tag = str(roster_player.get("player_tag") or roster_player.get("tag") or "").strip().upper()
                    if tag:
                        player_names[tag] = str(roster_player.get("name") or roster_player.get("player_name") or "")
                for side_key in ("team_a", "team_b"):
                    side = as_dict(match.get(side_key))
                    for roster_player in dict_records(side.get("players")):
                        tag = str(roster_player.get("player_tag") or roster_player.get("tag") or "").strip().upper()
                        if tag:
                            player_names[tag] = str(roster_player.get("name") or roster_player.get("player_name") or player_names.get(tag) or "")

                # Consolida o vencedor por Set (MD3/MD5), somando os games do mesmo set.
                set_wins_by_number = {}
                for report in dict_records(match.get("games")):
                    report_set = str(report.get("set_number") or report.get("setNumber") or "").strip()
                    report_props = as_dict(report.get("properties"))
                    report_teams = dict_records(report_props.get("teams"))
                    for report_team_index, report_team in enumerate(report_teams):
                        if not report_team.get("isWinner"):
                            continue
                        report_side_key = "team_a" if report_team_index == 0 else "team_b"
                        report_side = as_dict(match.get(report_side_key))
                        report_team_info = as_dict(report_side.get("team"))
                        report_side_id = str(
                            report_team.get("team_id") or report_side.get("team_id") or
                            report_side.get("entrant_id") or report_team_info.get("id") or ""
                        )
                        if report_side_id:
                            set_wins_by_number.setdefault(report_set, {})
                            set_wins_by_number[report_set][report_side_id] = (
                                set_wins_by_number[report_set].get(report_side_id, 0) + 1
                            )
                set_winner_by_number = {}
                for report_set, team_scores in set_wins_by_number.items():
                    ordered_scores = sorted(team_scores.items(), key=lambda entry: entry[1], reverse=True)
                    if ordered_scores and (len(ordered_scores) == 1 or ordered_scores[0][1] > ordered_scores[1][1]):
                        set_winner_by_number[report_set] = ordered_scores[0][0]

                seen_stats = set()
                for game in dict_records(match.get("games")):
                    properties = as_dict(game.get("properties"))
                    game_location = as_dict(properties.get("location"))
                    game_map = str(game_location.get("name") or match.get("map") or "")
                    game_mode = str(game_location.get("gameMode") or game_location.get("mode") or match.get("mode") or "")
                    duration_value = properties.get("duration") or properties.get("durationSeconds") or properties.get("duration_seconds")
                    try:
                        game_duration = float(duration_value) if duration_value not in (None, "") else None
                    except (TypeError, ValueError):
                        game_duration = None
                    if game_duration is not None and game_duration > 1000:
                        game_duration /= 1000.0

                    game_number = game.get("game_number") or game.get("gameNumber") or ""
                    set_number = game.get("set_number") or game.get("setNumber") or ""
                    for game_team_index, game_team in enumerate(dict_records(properties.get("teams"))):
                        side_key = "team_a" if game_team_index == 0 else "team_b"
                        side_source = as_dict(match.get(side_key))
                        side_team = as_dict(side_source.get("team"))
                        side_id = str(game_team.get("team_id") or side_source.get("team_id") or side_source.get("entrant_id") or side_team.get("id") or "")
                        side_name = str(game_team.get("name") or side_source.get("name") or side_team.get("name") or "")
                        game_key = (match_key, str(game_number), str(set_number))
                        for player in dict_records(game_team.get("players")):
                            tag = str(player.get("tag") or player.get("player_tag") or player.get("playerTag") or "").strip().upper()
                            raw_brawler = player.get("brawler") or player.get("character") or player.get("pickedBrawler") or player.get("brawlerName") or player.get("pick")
                            resolved_brawler = brawler(raw_brawler, catalog)
                            brawler_name = str(resolved_brawler.get("name") or "") if isinstance(resolved_brawler, dict) else str(resolved_brawler or "")
                            if brawler_name:
                                map_picks.append({
                                    "id_partida": match_key, "game_number": game_number, "set_number": set_number,
                                    "regiao": code, "mapa": game_map, "modo": game_mode,
                                    "data_adicao": game.get("created_at") or date_value,
                                    "id_time": side_id, "nome_time": side_name, "brawler": brawler_name,
                                    "match_winner_id": match_winner_id,
                                    "match_winner_name": match_winner_name,
                                    "set_winner_id": set_winner_by_number.get(str(set_number).strip(), ""),
                                    "team_a_entrant_id": match_team_a_entrant,
                                    "team_b_entrant_id": match_team_b_entrant,
                                })
                            if not tag or not brawler_name:
                                continue

                            stats = as_dict(player.get("statistics") or player.get("stats") or player.get("playerStats"))
                            brawler_info = as_dict(player.get("brawler"))
                            def named_choice(*values):
                                for value in values:
                                    if isinstance(value, dict):
                                        candidate = value.get("name") or value.get("label") or value.get("value")
                                    else:
                                        candidate = value
                                    candidate = str(candidate or "").strip()
                                    if candidate and candidate not in ("0", "—", "-"):
                                        return candidate
                                return ""
                            gadget_name = named_choice(player.get("gadget"), brawler_info.get("gadget"))
                            star_power_name = named_choice(
                                player.get("starPower"), player.get("star_power"),
                                brawler_info.get("starPower"), brawler_info.get("star_power")
                            )
                            hypercharge_name = named_choice(player.get("hypercharge"), brawler_info.get("hypercharge"))

                            def numeric_stat(*keys):
                                for key in keys:
                                    value = stats.get(key)
                                    if value in (None, ""):
                                        continue
                                    try:
                                        number = float(value)
                                        if number == number and abs(number) != float("inf"):
                                            return number
                                    except (TypeError, ValueError):
                                        pass
                                return None

                            kills = numeric_stat("kills", "killCount")
                            deaths = numeric_stat("deaths", "deathCount")
                            damage = numeric_stat("damageDealt", "damage", "totalDamage")
                            healing = numeric_stat("healingDone", "healing", "heals", "healingDoneToTeamMates")
                            damage_received = numeric_stat("damageReceived", "damageTaken", "totalDamageReceived", "totalDamageTaken")
                            direct_dps = numeric_stat("dps", "damagePerSecond")
                            # Objetivos específicos dos modos; não confundir dano geral
                            # com dano no cofre nem inferir gemas a partir do resultado.
                            # Os relatórios MATCH STATS do Matcherino armazenam os objetivos
                            # por jogador. Aceita camelCase e snake_case sem usar dano geral.
                            gems_collected = numeric_stat(
                                "gemGrabGemsCollected", "gemsCollected", "gem_grab_gems_collected"
                            )
                            safe_damage = numeric_stat(
                                "totalDamageToSafe", "damageToSafe", "total_damage_to_safe", "damage_to_safe"
                            )
                            zone_percentage = numeric_stat(
                                "hotZoneInsideZonePercentage", "zoneControlPercentage",
                                "hot_zone_inside_zone_percentage"
                            )
                            dps_value = direct_dps
                            if dps_value is None and damage is not None and game_duration and game_duration > 0:
                                dps_value = damage / game_duration

                            if all(value is None for value in (
                                kills, deaths, damage, healing, damage_received, dps_value,
                                gems_collected, safe_damage, zone_percentage
                            )) and not any((gadget_name, star_power_name, hypercharge_name)):
                                continue
                            record_key = (match_key, str(game_number), str(set_number), tag, brawler_name.upper())
                            if record_key in seen_stats:
                                continue
                            seen_stats.add(record_key)
                            player_stats.append({
                                "id_partida": match_key,
                                "event_id": str(event_id),
                                "bracket_id": str(bracket.get("bracket_id")),
                                "match_id": str(match.get("id")),
                                "match_winner_id": match_winner_id,
                                "match_winner_name": match_winner_name,
                                "set_winner_id": set_winner_by_number.get(str(set_number).strip(), ""),
                                "pick_order": player.get("pickOrder") or player.get("pick_order") or player.get("draftOrder") or player.get("draft_order"),
                                "team_a_entrant_id": match_team_a_entrant,
                                "team_b_entrant_id": match_team_b_entrant,
                                "game_number": game_number,
                                "set_number": set_number,
                                "regiao": code,
                                "mapa": game_map,
                                "modo": game_mode,
                                "data_adicao": game.get("created_at") or date_value,
                                "tag": tag,
                                "name": player_names.get(tag) or str(player.get("name") or player.get("playerName") or tag),
                                "id_time": str(side_id or ""),
                                "nome_time": str(side_name or ""),
                                "brawler": brawler_name,
                                "kills": kills,
                                "deaths": deaths,
                                "damage": damage,
                                "healing": healing,
                                "damage_received": damage_received,
                                "dps": dps_value,
                                "gems_collected": gems_collected,
                                "safe_damage": safe_damage,
                                "zone_percentage": zone_percentage,
                                "duration": game_duration,
                                "win": bool(game_team.get("isWinner")),
                                "gadget": gadget_name,
                                "star_power": star_power_name,
                                "hypercharge": hypercharge_name,
                            })
                        for banned in dict_records(game_team.get("bans")):
                            banned_name = str(banned.get("name") or "").strip()
                            if banned_name:
                                map_bans.append({
                                    "id_partida": match_key, "game_number": game_number, "set_number": set_number,
                                    "regiao": code, "mapa": game_map, "modo": game_mode,
                                    "data_adicao": game.get("created_at") or date_value,
                                    "id_time": side_id, "nome_time": side_name, "brawler": banned_name,
                                })
    
                match_bans = as_dict(match.get("bans"))
                # Fallback para brackets que guardam bans apenas no nível do confronto.
                # Quando há vários mapas, associa os bans a cada game somente se nenhum
                # report já publicou bans específicos por game.
                if not any(item.get("id_partida") == match_key for item in map_bans):
                    seen_game_contexts = set()
                    for game_index, game in enumerate(dict_records(match.get("games"))):
                        properties = as_dict(game.get("properties"))
                        location = as_dict(properties.get("location"))
                        fallback_map = str(location.get("name") or match.get("map") or "")
                        fallback_mode = str(location.get("gameMode") or location.get("mode") or match.get("mode") or "")
                        fallback_game = str(game.get("game_number") or game.get("gameNumber") or game_index + 1)
                        fallback_set = str(game.get("set_number") or game.get("setNumber") or "")
                        context_key = (fallback_map, fallback_mode, fallback_game, fallback_set)
                        if context_key in seen_game_contexts:
                            continue
                        seen_game_contexts.add(context_key)
                        for fallback_side_key in ("team_a", "team_b"):
                            fallback_side = as_dict(match.get(fallback_side_key))
                            fallback_team = as_dict(fallback_side.get("team"))
                            fallback_side_bans = dict_records(match_bans.get(fallback_side_key))
                            for banned in fallback_side_bans:
                                banned_name = str(banned.get("name") or "").strip()
                                if banned_name:
                                    map_bans.append({
                                        "id_partida": match_key, "game_number": fallback_game, "set_number": fallback_set,
                                        "regiao": code, "mapa": fallback_map, "modo": fallback_mode,
                                        "data_adicao": date_value,
                                        "id_time": str(fallback_side.get("team_id") or fallback_side.get("entrant_id") or fallback_team.get("id") or ""),
                                        "nome_time": str(fallback_side.get("name") or fallback_team.get("name") or ""),
                                        "brawler": banned_name,
                                    })
                for side_key in ("team_a", "team_b"):
                    side = as_dict(match.get(side_key))
                    team = as_dict(side.get("team"))
                    for banned in dict_records(match_bans.get(side_key)):
                        if not banned.get("name"):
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
                            "status": match.get("status") or "",
                            "is_completed": bool(match.get("is_completed")),
                        })

    region_counts = {
        region: sum(1 for item in result.values() if region_code(item, catalog) == region)
        for region in REGIONS
    }
    region_counts["ALL"] = sum(1 for item in result.values() if region_code(item, catalog) == "ALL")

    # Atualiza o catálogo público de eventos usado pela interface.
    public_events = sorted(
        metadata.values(),
        key=lambda item: (item.get("start_at") or "", item.get("title") or ""),
        reverse=True
    )
    public_output = {
        "version": 3,
        "updated_at": now_iso(),
        "source": "Matcherino public event search API · game=122",
        "coverage_note": "Eventos públicos de Brawl Stars encontrados por busca paginada, sem filtro Gold/Silver/Featured.",
        "total_events": len(public_events),
        "current_cycle": {
            "active_api_total": cycle_counts["active"]["total"],
            "active_pages_read": cycle_counts["active"]["pages"],
            "active_loaded": cycle_counts["active"].get("fetched", 0),
            "closed_api_total": cycle_counts["closed_recent"]["total"],
            "closed_pages_read": cycle_counts["closed_recent"]["pages"],
            "closed_loaded": cycle_counts["closed_recent"].get("fetched", 0),
            "events_discovered": len(discovered),
            "events_by_region": {
                region: cycle_counts["active"]["regions"].get(region, 0) +
                        cycle_counts["closed_recent"]["regions"].get(region, 0)
                for region in REGIONS
            },
            "other": cycle_counts["active"]["regions"].get("ALL", 0) +
                     cycle_counts["closed_recent"]["regions"].get("ALL", 0),
        },
        "events": public_events,
    }
    EVENTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    EVENTS_FILE.write_text(
        json.dumps(public_output, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8"
    )

    # Detalhes completos ficam em arquivos separados; o navegador baixa sob demanda.
    DETAIL_DIR.mkdir(parents=True, exist_ok=True)
    index_tournaments = []
    for event_id, tournament in result.items():
        detail = safe_value(dict(tournament))
        detail["detail_url"] = "data/api/matcherino_bracket_details/" + str(event_id) + ".json"
        detail_path = DETAIL_DIR / (str(event_id) + ".json")
        temporary = detail_path.with_suffix(".json.tmp")
        temporary.write_text(
            json.dumps(detail, ensure_ascii=False, separators=(",", ":")) + "\n",
            encoding="utf-8"
        )
        temporary.replace(detail_path)

        summary = {
            key: value for key, value in tournament.items()
            if key not in {"brackets", "rounds", "matches", "entrants", "standings", "rules_html", "description_html"}
        }
        summary["detail_url"] = detail["detail_url"]
        summary["has_bracket"] = bool(tournament.get("brackets"))
        index_tournaments.append(summary)

    output = {
        "version": 4,
        "updated_at": now_iso(),
        "source": "Matcherino public tournament API",
        "schema": "index + lazy tournament details",
        "coverage_note": "Dados públicos do Matcherino; identificadores internos de autenticação são removidos; detalhes carregados sob demanda.",
        "total_tournaments": len(result),
        "current_cycle_updated": len(updated),
        "region_counts": region_counts,
        "cycle_region_counts": public_output["current_cycle"]["events_by_region"],
        "cycle_other_count": public_output["current_cycle"]["other"],
        "cycle_events_found": len(discovered),
        "cycle_active_api_total": cycle_counts["active"]["total"],
        "cycle_closed_api_total": cycle_counts["closed_recent"]["total"],
        "errors": errors,
        "tournaments": sorted(index_tournaments, key=lambda item: (item.get("start_at") or "", item.get("title") or ""), reverse=True),
        "match_index": match_index,
        "total_matches": len(match_index),
        "bans": bans,
        "total_bans": len(bans),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUT.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    temporary.replace(OUT)

    BANS_OUT.parent.mkdir(parents=True, exist_ok=True)
    BANS_OUT.write_text(json.dumps({
        "version": 2,
        "updated_at": now_iso(),
        "source": "Matcherino public bracket API",
        "total_bans": len(bans),
        "bans": bans,
        "total_matches": len(match_index),
        "match_index": match_index,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    PLAYER_STATS_OUT.parent.mkdir(parents=True, exist_ok=True)
    PLAYER_STATS_OUT.write_text(json.dumps({
        "version": 1,
        "updated_at": now_iso(),
        "source": "Matcherino public game reports · player statistics",
        "total_records": len(player_stats),
        "records": player_stats,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    # Os índices analíticos usam apenas eventos Silver/Gold ou com recompensa explícita.
    eligible_event_ids = {
        str(event_id) for event_id, tournament in result.items()
        if event_is_stats_eligible(tournament)
    }
    eligible_match_ids = {
        str(item.get("id_partida") or "") for item in match_index
        if str(item.get("event_id") or "") in eligible_event_ids
    }
    match_index = [item for item in match_index if str(item.get("event_id") or "") in eligible_event_ids]
    bans = [item for item in bans if str(item.get("event_id") or "") in eligible_event_ids]
    player_stats = [item for item in player_stats if str(item.get("event_id") or "") in eligible_event_ids]
    map_picks = [item for item in map_picks if str(item.get("id_partida") or "") in eligible_match_ids]
    map_bans = [item for item in map_bans if str(item.get("id_partida") or "") in eligible_match_ids]

    # Resumo compacto de picks/bans por mapa, sem exigir que o navegador
    # carregue os relatórios individuais de dezenas de milhares de jogadores.
    map_groups = {}

    def map_stats_day_key(value):
        raw = str(value or "").strip()
        if not raw:
            return ""
        try:
            parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
            return parsed.date().isoformat()
        except (TypeError, ValueError):
            return raw[:10] if len(raw) >= 10 else ""

    def map_key(region_value, mode_value, map_value, date_value=None):
        clean = lambda value: re.sub(r"[^a-z0-9]+", "", str(value or "").lower())
        day = map_stats_day_key(date_value)
        return (str(region_value or "ALL").upper(), clean(mode_value), clean(map_value), day)

    def ensure_map_group(region_value, mode_value, map_value, date_value=None):
        key = map_key(region_value, mode_value, map_value, date_value)
        if not key[1] or not key[2]:
            return None
        group = map_groups.get(key)
        if group is None:
            group = {
                "regiao": key[0], "modo": str(mode_value), "mapa": str(map_value),
                "data_adicao": key[3],
                "games_seen": set(), "sets_seen": set(), "matches_seen": set(),
                "seen_set_picks": set(), "total_bans": 0, "brawlers": {},
            }
            map_groups[key] = group
        return group

    def ensure_map_brawler(group, name):
        key = re.sub(r"[^a-z0-9]+", "", str(name or "").lower())
        if not key:
            return None
        if key not in group["brawlers"]:
            group["brawlers"][key] = {
                "brawler": str(name), "pick_games": set(), "pick_sets": set(),
                "pick_matches": set(), "pick_set_keys": set(), "pick_set_wins": set(),
                "ban_games": set(), "ban_sets": set(), "ban_matches": set(), "ban_set_keys": set(),
            }
        return group["brawlers"][key]

    def matcherino_set_key(item):
        match_id = str(item.get("id_partida") or "").strip()
        set_number = str(item.get("set_number") or "").strip()
        game_number = str(item.get("game_number") or "").strip()
        if not match_id:
            return ""
        # setNumber agrupa os games do mesmo Set; gameNumber é fallback legado.
        suffix = "SET|" + set_number if set_number else "GAME|" + game_number
        return match_id + "|" + suffix

    # Picks: uma ocorrência por Brawler + equipe + Set, nunca por Game ou Match inteiro.
    for item in map_picks:
        date_value = item.get("data_adicao")
        group = ensure_map_group(item.get("regiao"), item.get("modo"), item.get("mapa"), date_value)
        if not group:
            continue
        match_id = str(item.get("id_partida") or "").strip()
        game_id = "|".join((match_id, str(item.get("game_number") or ""), str(item.get("set_number") or "")))
        set_id = matcherino_set_key(item)
        if game_id:
            group["games_seen"].add(game_id)
        if set_id:
            group["sets_seen"].add(set_id)
        if match_id:
            group["matches_seen"].add(match_id)

        brawler_row = ensure_map_brawler(group, item.get("brawler"))
        if not brawler_row:
            continue
        if game_id:
            brawler_row["pick_games"].add(game_id)
        team_id = str(item.get("id_time") or item.get("nome_time") or "").strip()
        brawler_key = re.sub(r"[^a-z0-9]+", "", str(item.get("brawler") or "").lower())
        set_pick_key = "|".join((set_id, team_id.upper(), brawler_key))
        if set_id and team_id and set_pick_key not in brawler_row["pick_set_keys"]:
            brawler_row["pick_set_keys"].add(set_pick_key)
            brawler_row["pick_sets"].add(set_id)
            group["seen_set_picks"].add(set_pick_key)
            if str(item.get("set_winner_id") or "").strip() == team_id:
                brawler_row["pick_set_wins"].add(set_pick_key)
        if match_id:
            brawler_row["pick_matches"].add(match_id)

    # Bans: também uma ocorrência por Brawler + equipe + Set.
    for item in map_bans:
        date_value = item.get("data_adicao")
        group = ensure_map_group(item.get("regiao"), item.get("modo"), item.get("mapa"), date_value)
        if not group:
            continue
        match_id = str(item.get("id_partida") or "").strip()
        game_id = "|".join((match_id, str(item.get("game_number") or ""), str(item.get("set_number") or "")))
        set_id = matcherino_set_key(item)
        if game_id:
            group["games_seen"].add(game_id)
        if set_id:
            group["sets_seen"].add(set_id)
        if match_id:
            group["matches_seen"].add(match_id)
        brawler_row = ensure_map_brawler(group, item.get("brawler"))
        if not brawler_row:
            continue
        if game_id:
            brawler_row["ban_games"].add(game_id)
        team_id = str(item.get("id_time") or item.get("nome_time") or "").strip()
        brawler_key = re.sub(r"[^a-z0-9]+", "", str(item.get("brawler") or "").lower())
        set_ban_key = "|".join((set_id, team_id.upper(), brawler_key))
        if set_id and set_ban_key not in brawler_row["ban_set_keys"]:
            brawler_row["ban_set_keys"].add(set_ban_key)
            brawler_row["ban_sets"].add(set_id)
            group["total_bans"] += 1
        if match_id:
            brawler_row["ban_matches"].add(match_id)

    # O agregado ALL une regiões, mantendo cada Match/Set apenas uma vez.
    for group in list(map_groups.values()):
        aggregate = ensure_map_group("ALL", group["modo"], group["mapa"], group["data_adicao"])
        if aggregate is group:
            continue
        aggregate["games_seen"].update(group["games_seen"])
        aggregate["sets_seen"].update(group["sets_seen"])
        aggregate["matches_seen"].update(group["matches_seen"])
        aggregate["seen_set_picks"].update(group["seen_set_picks"])
        aggregate["total_bans"] += group["total_bans"]
        for brawler_key, item in group["brawlers"].items():
            target = ensure_map_brawler(aggregate, item["brawler"])
            for field in ("pick_games", "pick_sets", "pick_matches", "pick_set_keys", "pick_set_wins",
                          "ban_games", "ban_sets", "ban_matches", "ban_set_keys"):
                target[field].update(item[field])

    map_records = []
    for group in map_groups.values():
        games_count = len(group["games_seen"])
        sets_count = len(group["sets_seen"])
        matches_count = len(group["matches_seen"])
        brawlers = []
        for item in group["brawlers"].values():
            picks = len(item["pick_set_keys"])
            bans = len(item["ban_set_keys"])
            brawlers.append({
                "brawler": item["brawler"],
                "picks": picks, "wins": len(item["pick_set_wins"]),
                "pick_games": len(item["pick_games"]), "pick_sets": len(item["pick_sets"]),
                "pick_matches": len(item["pick_matches"]),
                "pick_rate": round(picks / len(group["seen_set_picks"]) * 100, 2) if group["seen_set_picks"] else 0,
                "bans": bans, "ban_games": len(item["ban_games"]),
                "ban_sets": len(item["ban_sets"]), "ban_matches": len(item["ban_matches"]),
                "ban_rate": round(len(item["ban_sets"]) / sets_count * 100, 2) if sets_count else 0,
            })
        map_records.append({
            "regiao": group["regiao"], "modo": group["modo"], "mapa": group["mapa"],
            "data_adicao": group["data_adicao"],
            "games": games_count, "sets": sets_count, "matches": matches_count,
            "total_picks": len(group["seen_set_picks"]), "total_bans": group["total_bans"],
            "brawlers": sorted(brawlers, key=lambda item: (-(item["picks"] + item["bans"]), item["brawler"])),
        })
    map_records.sort(key=lambda item: (
        item["regiao"], item["modo"].lower(), item["mapa"].lower(), item["data_adicao"]
    ))
    MAP_BRAWLER_STATS_OUT.parent.mkdir(parents=True, exist_ok=True)
    MAP_BRAWLER_STATS_OUT.write_text(json.dumps({
        "version": 3, "updated_at": now_iso(),
        "source": "Matcherino bracket matches · Set-level picks and bans, daily map records",
        "total_maps": len(map_records), "records": map_records,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    # Índices compactos e separados por dia: o navegador não precisa baixar o
    # feed completo de bans (mais de 10 MB) para montar META e a lista de bans
    # de um time. Cada registro contém apenas contagens por mapa ou equipe.
    def day_key(value):
        raw = str(value or "").strip()
        if not raw:
            return ""
        try:
            parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
            return parsed.date().isoformat()
        except (TypeError, ValueError):
            return raw[:10] if len(raw) >= 10 else ""

    compact_map_groups = {}
    compact_team_groups = {}

    def compact_map_group(region_value, mode_value, map_value, date_value):
        region = str(region_value or "ALL").upper()
        mode = str(mode_value or "").strip()
        map_name = str(map_value or "").strip()
        day = day_key(date_value)
        if not mode or not map_name:
            return None
        key = (region, re.sub(r"[^a-z0-9]+", "", mode.lower()),
               re.sub(r"[^a-z0-9]+", "", map_name.lower()), day)
        group = compact_map_groups.get(key)
        if group is None:
            group = {
                "regiao": region, "modo": mode, "mapa": map_name,
                "data_adicao": day, "games_seen": set(), "matches_seen": set(), "brawlers": {},
            }
            compact_map_groups[key] = group
        return group

    def compact_team_group(region_value, team_id, team_name, date_value):
        region = str(region_value or "ALL").upper()
        tid = str(team_id or "").strip()
        name = str(team_name or "").strip()
        day = day_key(date_value)
        if not tid and not name:
            return None
        key = (region, tid.upper(),
               re.sub(r"[^a-z0-9]+", "", name.lower()), day)
        group = compact_team_groups.get(key)
        if group is None:
            group = {
                "regiao": region, "id_time": tid, "nome_time": name,
                "data_adicao": day, "total_bans": 0, "brawlers": {},
                "_seen": set(),
            }
            compact_team_groups[key] = group
        return group

    for item in map_picks:
        game_id = "|".join((str(item.get("id_partida") or ""),
                            str(item.get("game_number") or ""),
                            str(item.get("set_number") or "")))
        for region_value in (str(item.get("regiao") or "ALL").upper(),):
            group = compact_map_group(region_value, item.get("modo"), item.get("mapa"), item.get("data_adicao"))
            if group and game_id:
                group["games_seen"].add(game_id)
                match_id = str(item.get("id_partida") or "")
                if match_id:
                    group["matches_seen"].add(match_id)

    seen_team_bans = set()
    for item in map_bans:
        game_id = "|".join((str(item.get("id_partida") or ""),
                            str(item.get("game_number") or ""),
                            str(item.get("set_number") or "")))
        day = day_key(item.get("data_adicao"))
        region_value = str(item.get("regiao") or "ALL").upper()
        group = compact_map_group(region_value, item.get("modo"), item.get("mapa"), day)
        if group and game_id:
            group["games_seen"].add(game_id)
            match_id = str(item.get("id_partida") or "")
            if match_id:
                group["matches_seen"].add(match_id)
        name = str(item.get("brawler") or "").strip()
        if not name:
            continue
        if group:
            bkey = re.sub(r"[^a-z0-9]+", "", name.lower())
            entry = group["brawlers"].setdefault(bkey, {
                "brawler": name, "bans": 0, "ban_games": set(), "ban_matches": set(),
            })
            entry["bans"] += 1
            if game_id:
                entry["ban_games"].add(game_id)
            match_id = str(item.get("id_partida") or "")
            if match_id:
                entry["ban_matches"].add(match_id)

        team_group = compact_team_group(region_value, item.get("id_time"), item.get("nome_time"), day)
        if not team_group:
            continue
        dedupe = (game_id, str(item.get("id_time") or ""), 
                  re.sub(r"[^a-z0-9]+", "", name.lower()),
                  re.sub(r"[^a-z0-9]+", "", str(item.get("mapa") or "").lower()))
        if dedupe in team_group["_seen"]:
            continue
        team_group["_seen"].add(dedupe)
        team_group["total_bans"] += 1
        bkey = re.sub(r"[^a-z0-9]+", "", name.lower())
        team_brawler = team_group["brawlers"].setdefault(bkey, {
            "brawler": name, "bans": 0, "maps": set(),
        })
        team_brawler["bans"] += 1
        if item.get("mapa"):
            team_brawler["maps"].add(str(item.get("mapa")))

    compact_map_records = []
    for group in compact_map_groups.values():
        compact_map_records.append({
            "regiao": group["regiao"], "modo": group["modo"], "mapa": group["mapa"],
            "data_adicao": group["data_adicao"], "games": len(group["games_seen"]),
            "matches": len(group["matches_seen"]),
            "brawlers": [
                {"brawler": item["brawler"], "bans": item["bans"],
                 "ban_games": len(item["ban_games"]), "ban_matches": len(item["ban_matches"])}
                for item in group["brawlers"].values()
            ],
        })
    compact_map_records.sort(key=lambda item: (
        item["regiao"], item["modo"].lower(), item["mapa"].lower(), item["data_adicao"]
    ))
    MAP_BANS_OUT.parent.mkdir(parents=True, exist_ok=True)
    MAP_BANS_OUT.write_text(json.dumps({
        "version": 1, "updated_at": now_iso(), "source": "Matcherino compact map bans",
        "total_records": len(compact_map_records), "records": compact_map_records,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    compact_team_records = []
    for group in compact_team_groups.values():
        compact_team_records.append({
            "regiao": group["regiao"], "id_time": group["id_time"],
            "nome_time": group["nome_time"], "data_adicao": group["data_adicao"],
            "total_bans": group["total_bans"],
            "brawlers": [
                {"brawler": item["brawler"], "bans": item["bans"], "maps": sorted(item["maps"])}
                for item in group["brawlers"].values()
            ],
        })
    compact_team_records.sort(key=lambda item: (
        item["regiao"], item["nome_time"].lower(), item["data_adicao"]
    ))
    TEAM_BANS_OUT.parent.mkdir(parents=True, exist_ok=True)
    TEAM_BANS_OUT.write_text(json.dumps({
        "version": 1, "updated_at": now_iso(), "source": "Matcherino compact team bans",
        "total_records": len(compact_team_records), "records": compact_team_records,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


    # Tags públicas dos participantes. Os registros completos de jogador também
    # aparecem nos confrontos e reports, mesmo quando entrant.players omite a tag.
    tournament_tag_entries = {}

    def register_tournament_tag(tournament_id, tournament, tag_value, side=None):
        if not event_is_stats_eligible(tournament):
            return
        tag = str(tag_value or "").strip().upper()
        if not tag:
            return
        tag = tag if tag.startswith("#") else "#" + tag
        start_at = tournament.get("start_at") or tournament.get("date") or ""
        end_at = tournament.get("end_at") or tournament.get("finalized_at") or ""
        side = side or {}
        team = side.get("team") if isinstance(side.get("team"), dict) else {}
        entry = {
            "tag": tag,
            "event_id": str(tournament_id),
            "event_title": str(tournament.get("title") or ""),
            "team_id": str(side.get("team_id") or side.get("entrant_id") or team.get("id") or ""),
            "team_name": str(side.get("name") or team.get("name") or ""),
            "region": region_code(tournament, catalog),
            "start_at": start_at,
            "end_at": end_at,
            "status": str(tournament.get("status") or ""),
        }
        entries = tournament_tag_entries.setdefault(tag, [])
        key = (entry["event_id"], entry["team_id"])
        if not any((x.get("event_id"), x.get("team_id")) == key for x in entries):
            entries.append(entry)

    for tournament_id, tournament in result.items():
        if not isinstance(tournament, dict):
            continue

        # Tags da lista de participantes/entrants.
        for entrant in dict_records(tournament.get("entrants")):
            team = as_dict(entrant.get("team"))
            side = {
                "team_id": entrant.get("team_id") or team.get("id"),
                "name": entrant.get("name") or team.get("name"),
                "team": team,
            }
            for player in dict_records(entrant.get("players")):
                register_tournament_tag(tournament_id, tournament, player.get("player_tag") or player.get("tag"), side)

        # Tags extraídas do roster individual de cada confronto.
        for bracket in dict_records(tournament.get("brackets")):
            for match in dict_records(bracket.get("matches")):
                for side_key in ("team_a", "team_b"):
                    side = as_dict(match.get(side_key))
                    for player in dict_records(side.get("players")):
                        register_tournament_tag(tournament_id, tournament, player.get("player_tag") or player.get("tag"), side)

                # Os relatórios de cada jogo guardam as tags reais do Battle Stars.
                for game in dict_records(match.get("games")):
                    properties = as_dict(game.get("properties"))
                    for game_team in dict_records(properties.get("teams")):
                        for player in dict_records(game_team.get("players")):
                            register_tournament_tag(tournament_id, tournament, player.get("tag"), None)

                # Último fallback: nomes públicos de jogador anexados ao confronto.
                for player in dict_records(match.get("players")):
                    register_tournament_tag(tournament_id, tournament, player.get("player_tag") or player.get("tag"), None)

    # Fallback direto do array de confrontos do detalhe consolidado. Algumas versões
    # antigas guardam matches no nível do torneio em vez de dentro de brackets[].
    # Alguns snapshots antigos também trazem IDs/valores textuais neste campo;
    # somente objetos de partida (ou JSON válido serializado) são processados.
    for tournament_id, tournament in result.items():
        if not isinstance(tournament, dict):
            continue
        for match in dict_records(tournament.get("matches")):
            for side_key in ("team_a", "team_b"):
                side = as_dict(match.get(side_key))
                for player in dict_records(side.get("players")):
                    register_tournament_tag(tournament_id, tournament, player.get("player_tag") or player.get("tag"), side)
            for player in dict_records(match.get("players")):
                register_tournament_tag(tournament_id, tournament, player.get("player_tag") or player.get("tag"), None)
            for game in dict_records(match.get("games")):
                properties = as_dict(game.get("properties"))
                for game_team in dict_records(properties.get("teams")):
                    for player in dict_records(game_team.get("players")):
                        register_tournament_tag(tournament_id, tournament, player.get("tag"), None)

    tournament_tags = sorted(tournament_tag_entries)
    tag_entries = [entry for tag in tournament_tags for entry in tournament_tag_entries[tag]]
    TAGS_OUT.parent.mkdir(parents=True, exist_ok=True)
    TAGS_OUT.write_text(json.dumps({
        "version": 3,
        "updated_at": now_iso(),
        "source": "Matcherino public entrants, matches and game reports",
        "total_tags": len(tournament_tags),
        "tags": tournament_tags,
        "entries": tag_entries,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"[MATCHERINO][TAGS] {len(tournament_tags)} tags públicas em {len(tag_entries)} vínculos de torneio.")

    REGION_COUNTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    REGION_COUNTS_FILE.write_text(json.dumps({
        "version": 1,
        "updated_at": now_iso(),
        "regions": list(REGIONS),
        "stored_tournaments": region_counts,
        "cycle": public_output["current_cycle"],
        "errors": errors,
    }, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    write_region_summary(cycle_counts, result, len(updated), errors, len(bans), catalog)
    print("[MATCHERINO BRACKETS] " + " | ".join(f"{region}={region_counts[region]}" for region in (*REGIONS, "ALL")))
    print(
        f"[MATCHERINO BRACKETS] updated={len(updated)} events={len(discovered)} "
        f"matches={len(match_index)} bans={len(bans)} errors={errors}"
    )

if __name__ == "__main__":
    main()
