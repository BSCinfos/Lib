#!/usr/bin/env python3
"""Busca torneios públicos de Brawl Stars no Matcherino e publica o índice regional.

Usa apenas os endpoints GET públicos de eventos e catálogos. Não usa login,
cookies de conta, tokens ou endpoints de autenticação.
"""
from __future__ import annotations

import html
import json
import re
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

import requests

BASE = "https://matcherino.com"
API = BASE + "/__api"
GAME_ID = 122
ORG_ID = 1180
PAGE_SIZE = 100
MAX_PAGES = 20
OUT_EVENTS = Path("data/api/matcherino_public.json")
OUT_CATALOGS = Path("data/api/matcherino_catalogs.json")
REGIONS = ("SA", "EMEA", "NA", "EA", "CN")


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in {"p", "div", "br", "li", "h1", "h2", "h3", "h4", "h5", "tr"}:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in {"p", "div", "li", "h1", "h2", "h3", "h4", "h5", "tr"}:
            self.parts.append("\n")

    def handle_data(self, data):
        if data and data.strip():
            self.parts.append(data.strip())


def plain_text(value: Any, limit=12000) -> str:
    if value is None:
        return ""
    extractor = TextExtractor()
    try:
        extractor.feed(str(value))
        result = " ".join(" ".join(extractor.parts).split())
    except Exception:
        result = re.sub(r"<[^>]*>", " ", str(value))
        result = " ".join(html.unescape(result).split())
    return result[:limit]


def request_json(session, path, params=None, timeout=25):
    response = session.get(API + path, params=params or {}, timeout=timeout)
    response.raise_for_status()
    payload = response.json()
    if isinstance(payload, dict) and int(payload.get("status", 200) or 200) >= 400:
        raise RuntimeError("Matcherino API " + path + ": " + str(payload.get("status")))
    return payload.get("body") if isinstance(payload, dict) and "body" in payload else payload


def region_code(region_id, regions_by_id, event=None):
    item = regions_by_id.get(str(region_id)) or {}
    name = str(item.get("name") or "").upper()
    event = event if isinstance(event, dict) else {}
    meta = event.get("meta") if isinstance(event.get("meta"), dict) else {}
    zone = str(meta.get("zone") or event.get("timezone") or "").replace("_", "/").upper()
    country = str(event.get("country") or "").strip().upper()
    title = str(event.get("title") or "").upper()
    evidence = " ".join((name, country, zone, title))

    if name.startswith("SA/") or name == "SA" or country in {"BRAZIL", "BRASIL", "ARGENTINA", "CHILE", "PERU", "COLOMBIA"}:
        return "SA"
    if name.startswith("NA/") or name == "NA" or country in {"UNITED STATES", "USA", "CANADA", "MEXICO"}:
        return "NA"
    if name.startswith(("EU/", "ME/")) or name in {"EU", "ME", "EMEA"}:
        return "EMEA"
    if name.startswith(("AP/", "EA/", "ASIA/")) or name in {"AP", "EA", "ASIA"}:
        return "EA"
    if name.startswith(("CN/", "CHINA/")) or name in {"CN", "CHINA"} or country in {"CHINA", "MAINLAND CHINA"}:
        return "CN"

    # Alguns eventos não preenchem gameRegionId; usa apenas evidências explícitas
    # de país/fuso horário. Não classifica um torneio global por suposição.
    if any(token in evidence for token in ("SOUTH AMERICA", "AMERICA/SAO_PAULO", "AMERICA/ARGENTINA", "AMERICA/SANTIAGO", "AMERICA/LIMA")):
        return "SA"
    if any(token in evidence for token in ("EUROPE/", "EUROPE/", "AFRICA/", "ASIA/RIYADH", "ASIA/DUBAI", "ASIA/JERUSALEM")):
        return "EMEA"
    if any(token in evidence for token in ("AMERICA/NEW_YORK", "AMERICA/CHICAGO", "AMERICA/LOS_ANGELES", "AMERICA/DENVER", "AMERICA/DETROIT", "AMERICA/MEXICO")):
        return "NA"
    if any(token in evidence for token in ("ASIA/SHANGHAI", "ASIA/BEIJING", "ASIA/HONG_KONG")):
        return "CN"
    if "ASIA/" in evidence or "AUSTRALIA/" in evidence or "PACIFIC/" in evidence:
        return "EA"
    for code in ("SA", "EMEA", "NA", "EA", "CN"):
        if re.search(r"(^|[^A-Z])" + code + r"([^A-Z]|$)", evidence):
            return code
    return "ALL"


def fetch_catalogs(session):
    regions = request_json(session, "/games/regions") or []
    modes = request_json(session, "/games/modes") or []
    brawlers = request_json(session, "/games/brawlstars/brawlers") or []
    locations = request_json(session, "/games/brawlstars/match/locations") or []

    regions = [x for x in regions if isinstance(x, dict) and int(x.get("gameId") or GAME_ID) == GAME_ID]
    modes = [x for x in modes if isinstance(x, dict) and int(x.get("gameId") or GAME_ID) == GAME_ID]
    brawlers = [x for x in brawlers if isinstance(x, dict) and x.get("id") is not None]
    locations = [x for x in locations if isinstance(x, dict) and x.get("id") is not None]

    mode_by_id = {str(x.get("id")): x for x in modes}
    clean_locations = []
    for item in locations:
        game_mode = item.get("gameMode")
        if isinstance(game_mode, dict):
            mode_id = game_mode.get("id")
            mode_name = game_mode.get("name") or ""
        else:
            mode_id = game_mode
            mode_name = (mode_by_id.get(str(mode_id)) or {}).get("name", "")
        clean_locations.append({
            "id": item.get("id"),
            "name": item.get("name") or "",
            "mode_id": mode_id,
            "mode_name": mode_name,
        })

    catalog = {
        "version": 1,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "regions": [{"id": x.get("id"), "name": x.get("name") or ""} for x in regions],
        "modes": [{"id": x.get("id"), "name": x.get("name") or "", "image": x.get("image") or ""} for x in modes],
        "brawlers": [{"id": x.get("id"), "name": x.get("name") or "", "image": x.get("image") or ""} for x in brawlers],
        "locations": clean_locations,
    }
    return catalog, {str(x.get("id")): x for x in regions}


def fetch_events(session):
    found = {}
    page = 0
    total_pages = 1
    statuses = {}
    while page < min(MAX_PAGES, total_pages):
        # Sem filtro de status: inclui torneios próximos, em andamento e finalizados.
        payload = request_json(session, "/events/search", {
            "orgId": ORG_ID,
            "game": GAME_ID,
            "type": "tournament",
            "sort": "startAt,desc",
            "page": page,
            "pageSize": PAGE_SIZE,
        })
        if not isinstance(payload, dict):
            break
        items = payload.get("contents") or []
        total_pages = int(payload.get("pageCount") or 1)
        for item in items:
            if not isinstance(item, dict) or str(item.get("gameId")) != str(GAME_ID):
                continue
            if item.get("isDeleted"):
                continue
            event_id = item.get("id")
            if event_id is not None:
                found[str(event_id)] = item
                status = str(item.get("status") or "unknown").lower()
                statuses[status] = statuses.get(status, 0) + 1
        print(f"[MATCHERINO SEARCH] page={page+1}/{min(MAX_PAGES,total_pages)} items={len(items)}")
        if not items:
            break
        page += 1
        time.sleep(0.12)
    print("[MATCHERINO SEARCH STATUS] " + " | ".join(f"{key}={value}" for key, value in sorted(statuses.items())))
    return list(found.values()), total_pages


def normalize_event(item, regions_by_id):
    region_id = item.get("gameRegionId")
    code = region_code(region_id, regions_by_id, item)
    region_name = (regions_by_id.get(str(region_id)) or {}).get("name") or str(item.get("country") or item.get("timezone") or "Região não identificada")
    meta = item.get("meta") if isinstance(item.get("meta"), dict) else {}
    ids = item.get("bracketIds") if isinstance(item.get("bracketIds"), list) else []
    logo = item.get("heroImg") or item.get("thumbnailImg") or meta.get("backgroundImg") or ""
    rules_html = item.get("rules") or ""
    description_html = item.get("description") or ""
    prize = item.get("totalGoldRewardPayout")
    if prize in (None, ""):
        prize = item.get("totalBalance")
    return {
        "id": str(item.get("id")),
        "title": plain_text(item.get("title"), 300) or "Torneio Matcherino",
        "tier": str(item.get("supercellTier") or item.get("tier") or "").lower(),
        "status": str(item.get("status") or ""),
        "game_id": item.get("gameId"),
        "region_id": region_id,
        "region": region_name,
        "region_code": code,
        "date": item.get("startAt") or "",
        "end_at": item.get("endAt") or "",
        "start_at": item.get("startAt") or "",
        "format": plain_text(item.get("format") or item.get("kind") or "", 120),
        "rules": plain_text(rules_html),
        "rules_html": rules_html[:30000],
        "description": plain_text(description_html),
        "description_html": description_html[:30000],
        "prize_pool": prize,
        "prize_pool_label": str(meta.get("prizePoolLabel") or ""),
        "currency": "Gold / Matcherino",
        "logo_url": str(logo),
        "thumbnail_url": str(item.get("thumbnailImg") or ""),
        "background_url": str(meta.get("backgroundImg") or ""),
        "url": f"{BASE}/tournaments/{item.get('id')}",
        "bracket_ids": [str(x) for x in ids if x is not None],
        "bracket_kind": str(item.get("bracketKind") or ""),
        "bracket_status": str(item.get("bracketStatus") or ""),
        "bracket_size": item.get("bracketSize"),
        "bracket_entrants": item.get("bracketEntrants"),
        "has_bracket": bool(ids),
        "timezone": str(meta.get("zone") or item.get("timezone") or ""),
        "event_socials": {
            key: str((meta.get("eventSocials") or {}).get(key) or "")
            for key in ("twitch", "discord", "twitter", "youtube", "instagram")
        },
        "last_seen": datetime.now(timezone.utc).isoformat(),
        "source": "matcherino_public_events_api",
    }


def load_existing():
    if not OUT_EVENTS.exists():
        return {}
    try:
        payload = json.loads(OUT_EVENTS.read_text(encoding="utf-8"))
        return {str(x.get("id")): x for x in payload.get("events", []) if x.get("id")}
    except Exception:
        return {}


def main():
    session = requests.Session()
    session.headers.update({
        "User-Agent": "Mozilla/5.0 (compatible; BSCinfosMatcherinoIndexer/2.0)",
        "Accept": "application/json",
        "Referer": BASE + "/supercell?gameId=122",
    })
    catalog, regions_by_id = fetch_catalogs(session)
    discovered, pages = fetch_events(session)
    existing = load_existing()
    merged = dict(existing)
    current_ids = set()
    counts = {key: 0 for key in REGIONS}
    counts["ALL"] = 0

    for raw in discovered:
        event = normalize_event(raw, regions_by_id)
        current_ids.add(event["id"])
        if event["region_code"] in counts:
            counts[event["region_code"]] += 1
        else:
            counts["ALL"] += 1
        previous = merged.get(event["id"], {})
        merged[event["id"]] = {**previous, **event}
        # Preserva bracket IDs previamente descobertos se uma listagem vier parcial.
        if not merged[event["id"]].get("bracket_ids") and previous.get("bracket_ids"):
            merged[event["id"]]["bracket_ids"] = previous["bracket_ids"]
            merged[event["id"]]["has_bracket"] = True

    payload = {
        "version": 3,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "source": "Matcherino public events search API",
        "search": {"org_id": ORG_ID, "game_id": GAME_ID, "statuses": "all", "pages_read": min(MAX_PAGES, pages)},
        "region_counts": {key: counts[key] for key in (*REGIONS, "ALL")},
        "current_discovered": len(discovered),
        "total_events": len(merged),
        "events": sorted(merged.values(), key=lambda x: (x.get("start_at") or "", x.get("title") or ""), reverse=True),
    }
    OUT_EVENTS.parent.mkdir(parents=True, exist_ok=True)
    OUT_EVENTS.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    OUT_CATALOGS.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    print("[MATCHERINO] " + " | ".join(f"{key}={counts[key]}" for key in (*REGIONS, "ALL")))
    print(f"[MATCHERINO] Ativos encontrados={len(discovered)} | eventos armazenados={len(merged)} | páginas={min(MAX_PAGES,pages)}")
    for key in (*REGIONS, "ALL"):
        print(f"[MATCHERINO_REGION] {key}={counts[key]}")


if __name__ == "__main__":
    main()
