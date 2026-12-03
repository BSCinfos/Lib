#!/usr/bin/env python3
"""Importa somente informações visíveis em páginas públicas do Matcherino.
Não chama endpoints internos/privados. O arquivo JSON é acumulativo para preservar
eventos encontrados em execuções anteriores.
"""
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright

BASE = "https://matcherino.com"
LIST_URL = BASE + "/supercell?gameId=122"
OUT = Path("api/matcherino_public.json")
TIMEOUT = 20
HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; BSCinfosPublicTournamentIndexer/1.0)",
    "Accept": "text/html,application/xhtml+xml",
}
ID_RE = re.compile(r"/(?:supercell/)?tournaments/(\d+)")
REGION_RE = re.compile(r"Region\s*[:：]?\s*([^|\n]+)", re.I)
FORMAT_RE = re.compile(r"Format\s*[:：]?\s*([^|\n]+)", re.I)
DATE_RE = re.compile(r"Date\s*[:：]?\s*([^|\n]+)", re.I)


def get_soup(url):
    # A listagem é montada por JavaScript; requests sozinho recebe só o HTML inicial.
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(user_agent=HEADERS['User-Agent'], locale='en-US')
        try:
            page.goto(url, wait_until='domcontentloaded', timeout=60000)
            try:
                page.wait_for_selector("a[href*='/tournaments/']", timeout=30000)
            except Exception:
                page.mouse.wheel(0, 1800)
                page.wait_for_timeout(8000)
            return BeautifulSoup(page.content(), 'html.parser')
        finally:
            browser.close()

def visible_text(node):
    if not node:
        return ""
    bits = [node.get_text(" ", strip=True)]
    for element in node.find_all(["img", "svg"]):
        attrs = [
            element.get("alt") or "",
            element.get("title") or "",
            element.get("src") or "",
            " ".join(element.get("class", [])) if isinstance(element.get("class"), list) else (element.get("class") or ""),
            element.get("data-tier") or "",
        ]
        bits.append(" ".join(value for value in attrs if value))
    return re.sub(r"\s+", " ", " ".join(bits)).strip()


def find_cards(soup):
    found = {}
    for anchor in soup.find_all("a", href=True):
        match = ID_RE.search(anchor["href"])
        if not match:
            continue
        tournament_id = match.group(1)
        node = anchor
        best_text = visible_text(anchor)
        tier_bits = []
        # Alguns cartões mostram o nível apenas em classes, atributos ou imagens.
        for element in [anchor, *anchor.find_all(True)]:
            for attr in ("aria-label", "title", "alt", "data-tier", "data-level", "class"):
                value = element.get(attr)
                if isinstance(value, list):
                    value = " ".join(value)
                if value:
                    tier_bits.append(str(value))
        # Sobe poucos níveis e guarda o menor bloco ancestral que contenha texto útil.
        for _ in range(5):
            if not node.parent:
                break
            node = node.parent
            candidate = visible_text(node)
            for attr in ("aria-label", "title", "data-tier", "data-level", "class"):
                value = node.get(attr)
                if isinstance(value, list):
                    value = " ".join(value)
                if value:
                    tier_bits.append(str(value))
            if len(candidate) > len(best_text):
                best_text = candidate
            if len(candidate) > 1800:
                break
        title = ""
        for heading in node.find_all(["h1", "h2", "h3", "h4"]):
            title = heading.get_text(" ", strip=True)
            if title:
                break
        if not title:
            title = anchor.get_text(" ", strip=True) or best_text[:140]
        tier_match = re.search(r"\b(gold|silver)\b", " ".join(tier_bits + [best_text]), re.I)
        found[tournament_id] = {
            "id": tournament_id,
            "title": title,
            "card_text": best_text,
            "tier": tier_match.group(1).lower() if tier_match else "",
        }
    return list(found.values())


def normalize_region(value):
    raw = (value or "").strip()
    upper = raw.upper()
    if upper.startswith("SA") or "SOUTH AMERICA" in upper:
        return "SA"
    if upper.startswith("NA") or "NORTH AMERICA" in upper:
        return "NA"
    if upper.startswith(("EU", "EMEA")) or "EUROPE" in upper:
        return "EMEA"
    if upper.startswith(("APAC", "EA", "ASIA")) or "EAST ASIA" in upper:
        return "EA"
    return "ALL"


def extract_field(text, pattern):
    match = pattern.search(text or "")
    return match.group(1).strip() if match else ""



SECTION_LABELS = (
    "About", "Overview", "Rules", "Rulebook", "Registration", "Check In",
    "Bans", "Matches", "Results", "Participants", "Staff", "Prize Pool",
    "Teams", "Bracket", "Schedule", "Format", "Date", "Region",
)


def extract_sections(soup):
    """Extrai blocos de texto por rótulos conhecidos, sem guardar a página inteira."""
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()
    positions = []
    for label in SECTION_LABELS:
        match = re.search(r"(?<![A-Za-z])" + re.escape(label) + r"(?![A-Za-z])", text, re.I)
        if match:
            positions.append((match.start(), match.end(), label.lower()))
    positions.sort()
    sections = {}
    for index, (start, end, label) in enumerate(positions):
        stop = positions[index + 1][0] if index + 1 < len(positions) else min(len(text), end + 5000)
        value = text[end:stop].strip(" :—–-|·")
        if value and label not in sections:
            sections[label] = value[:5000]
    return sections


def section_value(sections, *labels):
    for label in labels:
        value = sections.get(label.lower())
        if value:
            return value
    return ""


def import_event(card, session):
    url = f"{BASE}/tournaments/{card['id']}"
    response = session.get(url, headers=HEADERS, timeout=TIMEOUT)
    response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")
    for node in soup(["script", "style", "noscript"]):
        node.decompose()
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()
    sections = extract_sections(soup)
    title_node = soup.find("h1")
    title = title_node.get_text(" ", strip=True) if title_node else card["title"]
    card_text = card.get("card_text", "")
    # O diretório consultado já é o catálogo público de torneios Supercell.
    # O nível pode existir apenas no cartão ou não ser exposto no HTML da página.
    tier_evidence = (card.get("tier", "") + " " + card_text + " " + text[:5000] + " " + title).lower()
    tier_match = re.search(r"\b(gold|silver)\b", tier_evidence)
    # Importa exclusivamente eventos com classificação Gold ou Silver explícita.
    if not tier_match:
        return None
    tier = tier_match.group(1)

    status = ""
    for candidate in ("In Progress", "Live", "Finalized", "Cancelled", "Upcoming", "Registration Open"):
        if re.search(r"\b" + re.escape(candidate) + r"\b", text, re.I):
            status = candidate
            break
    region = section_value(sections, "region")
    fmt = section_value(sections, "format")
    date = section_value(sections, "date")
    # Alguns templates não publicam estes metadados. Nunca preencher com
    # o texto integral da página.
    for name, value in (("region", region), ("format", fmt), ("date", date)):
        if value and (len(value) > 100 or len(value.split()) > 12):
            if name == "region": region = ""
            elif name == "format": fmt = ""
            else: date = ""
    return {
        "id": card["id"],
        "title": title or card["title"],
        "tier": tier,
        "status": status or "Status não identificado",
        "region": region or "Região não identificada",
        "region_code": normalize_region(region),
        "format": fmt,
        "date": date,
        "description": section_value(sections, "about", "overview")[:1800],
        "rules": section_value(sections, "rules", "rulebook")[:2200],
        "registration": section_value(sections, "registration")[:1200],
        "check_in": section_value(sections, "check in")[:1000],
        "participants": section_value(sections, "participants")[:1800],
        "teams": section_value(sections, "teams")[:1800],
        "matches": section_value(sections, "matches", "results")[:2200],
        "bracket": section_value(sections, "bracket")[:1800],
        "picks_bans": section_value(sections, "bans")[:1400],
        "prize_pool": section_value(sections, "prize pool")[:1000],
        "staff": section_value(sections, "staff")[:1000],
        "url": url,
        "source": "public_page",
        "last_seen": datetime.now(timezone.utc).isoformat(),
    }


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    old = {"version": 1, "updated_at": None, "events": []}
    if OUT.exists():
        try:
            old = json.loads(OUT.read_text(encoding="utf-8"))
        except Exception:
            pass
    known = {str(x.get("id")): x for x in old.get("events", []) if x.get("id")}

    session = requests.Session()
    soup = get_soup(LIST_URL)
    cards = find_cards(soup)
    if not cards:
        raise RuntimeError("O navegador abriu a listagem pública, mas não encontrou links de torneios; JSON anterior preservado.")

    imported = 0
    for card in cards:
        try:
            event = import_event(card, session)
            if not event:
                continue
            previous = known.get(event["id"], {})
            # Preserva campos já coletados se a página pública temporariamente omitir algum.
            for key in ("region", "region_code", "format", "date", "status"):
                invalid_previous = previous.get(key)
                if isinstance(invalid_previous, str) and (len(invalid_previous) > 120 or len(invalid_previous.split()) > 15):
                    invalid_previous = ""
                if event.get(key) in ("", "Região não identificada", "Status não identificado"):
                    event[key] = invalid_previous or event[key]
            known[event["id"]] = {**previous, **event}
            imported += 1
            time.sleep(0.25)
        except requests.RequestException as exc:
            print(f"[AVISO] Torneio {card['id']}: {exc}")
    if not known:
        raise RuntimeError("Nenhum torneio foi importado do diretório público; confira se a listagem contém links e se as páginas estão acessíveis. O JSON anterior foi preservado.")

    result = {
        "version": 1,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "source": LIST_URL,
        "coverage_note": "Arquivo acumulativo somente dos torneios Gold e Silver identificados explicitamente no diretório público consultado. Não representa um arquivo histórico completo.",
        "events": sorted(known.values(), key=lambda x: (x.get("date", ""), x.get("title", "").lower()), reverse=True),
    }
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(OUT)
    print(f"[OK] {imported} eventos públicos vistos nesta execução; {len(known)} preservados no histórico acumulado.")


if __name__ == "__main__":
    main()
