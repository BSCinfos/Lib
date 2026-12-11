#!/usr/bin/env python3
"""Leitor multicamadas de torneios públicos do Matcherino.
Combina HTML HTTP, DOM renderizado, metadados e JSON público incorporado.
Não chama endpoints privados nem contorna autenticação. O catálogo é acumulativo.
"""
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright

BASE = "https://matcherino.com"
LIST_URL = BASE + "/supercell?gameId=122"
OUT = Path("api/matcherino_public.json")
TIMEOUT = 25
HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; BSCinfosPublicTournamentIndexer/1.0)",
    "Accept": "text/html,application/xhtml+xml",
}
ID_RE = re.compile(r"/(?:supercell/)?tournaments/(\d+)", re.I)

FIELD_ALIASES = {
    "description": ("about", "overview", "description", "summary"),
    "rules": ("rules", "rulebook", "tournament rules"),
    "registration": ("registration", "register", "sign up"),
    "check_in": ("check in", "check-in", "checkin"),
    "participants": ("participants", "players", "competitors"),
    "teams": ("teams", "team list"),
    "matches": ("matches", "match results", "results", "schedule"),
    "bracket": ("bracket", "playoff bracket", "tournament bracket"),
    "picks_bans": ("bans", "picks and bans", "picks/bans", "draft"),
    "prize_pool": ("prize pool", "prizes", "prize"),
    "staff": ("staff", "organizers", "organisers", "administrators"),
    "region": ("region", "server region"),
    "format": ("format", "tournament format"),
    "date": ("date", "schedule date", "start date"),
}
LABELS = sorted({alias for aliases in FIELD_ALIASES.values() for alias in aliases}, key=len, reverse=True)


def compact(value, limit=5000):
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        value = json.dumps(value, ensure_ascii=False)
    value = re.sub(r"\s+", " ", str(value)).strip()
    return value[:limit]


def visible_text(node):
    return compact(node.get_text(" ", strip=True)) if node else ""


def meta_values(soup):
    values = []
    for tag in soup.find_all("meta"):
        key = tag.get("property") or tag.get("name") or tag.get("itemprop") or ""
        value = tag.get("content") or ""
        if key and value:
            values.append(f"{key}: {value}")
    return values


def json_scripts(soup):
    found = []
    for tag in soup.find_all("script"):
        kind = (tag.get("type") or "").lower()
        ident = (tag.get("id") or "").lower()
        raw = tag.string or tag.get_text()
        if not raw or len(raw) > 8_000_000:
            continue
        if "json" in kind or ident in ("__next_data__", "__nuxt_data__") or raw.lstrip().startswith(("{", "[")):
            try:
                found.append(json.loads(raw))
            except (ValueError, TypeError):
                continue
    return found


def walk_json(value, path=""):
    """Produz pares chave/valor de JSON público incorporado."""
    if isinstance(value, dict):
        for key, child in value.items():
            current = f"{path}.{key}" if path else str(key)
            if isinstance(child, (str, int, float)) and str(child).strip():
                yield str(key).lower().replace("_", " "), compact(child, 5000)
            yield from walk_json(child, current)
    elif isinstance(value, list):
        for child in value:
            yield from walk_json(child, path)


def json_field_values(blobs):
    result = {key: [] for key in FIELD_ALIASES}
    aliases = {alias.lower(): key for key, names in FIELD_ALIASES.items() for alias in names}
    for blob in blobs:
        for key, value in walk_json(blob):
            normalized = re.sub(r"[^a-z0-9 ]", "", key).strip()
            target = aliases.get(normalized)
            if target and value and value not in result[target]:
                result[target].append(value)
    return result


def extract_sections_from_text(text):
    text = compact(text, 200000)
    positions = []
    for label in LABELS:
        pattern = r"(?<![A-Za-z])" + re.escape(label) + r"(?![A-Za-z])"
        for match in re.finditer(pattern, text, re.I):
            positions.append((match.start(), match.end(), label))
    positions.sort()
    result = {key: [] for key in FIELD_ALIASES}
    aliases = {alias.lower(): key for key, names in FIELD_ALIASES.items() for alias in names}
    for index, (start, end, label) in enumerate(positions):
        stop = positions[index + 1][0] if index + 1 < len(positions) else min(len(text), end + 3500)
        value = text[end:stop].strip(" :—–-|·")
        target = aliases[label.lower()]
        if value and len(value) > 1 and value not in result[target]:
            result[target].append(value[:5000])
    return result


def extract_dom_sections(soup):
    result = {key: [] for key in FIELD_ALIASES}
    aliases = {re.sub(r"[^a-z0-9 ]", "", alias.lower()): key
               for key, names in FIELD_ALIASES.items() for alias in names}
    for heading in soup.find_all(["h1", "h2", "h3", "h4", "h5", "dt", "button", "summary"]):
        label = re.sub(r"[^a-z0-9 ]", "", visible_text(heading).lower())
        target = aliases.get(label)
        if not target:
            continue
        chunks = []
        sibling = heading.find_next_sibling()
        steps = 0
        while sibling and sibling.name not in ("h1", "h2", "h3", "h4", "h5", "dt") and steps < 8:
            value = visible_text(sibling)
            if value:
                chunks.append(value)
            sibling = sibling.find_next_sibling()
            steps += 1
        if not chunks:
            parent = heading.parent
            value = visible_text(parent)
            if value and value != visible_text(heading):
                chunks.append(value.replace(visible_text(heading), "", 1).strip())
        value = compact(" ".join(chunks), 5000)
        if value and value not in result[target]:
            result[target].append(value)
    return result


def merge_candidates(*sources):
    merged = {key: [] for key in FIELD_ALIASES}
    for source in sources:
        for key, values in source.items():
            if isinstance(values, str):
                values = [values]
            for value in values or []:
                value = compact(value, 5000)
                if value and value not in merged[key]:
                    merged[key].append(value)
    return merged


def choose(values, limit):
    for value in values:
        value = compact(value, limit)
        if value and len(value) > 1:
            return value
    return ""


def card_text(anchor):
    bits = [visible_text(anchor)]
    for element in [anchor, *anchor.find_all(True)]:
        for attr in ("aria-label", "title", "alt", "data-tier", "data-level", "class"):
            value = element.get(attr)
            if value:
                bits.append(" ".join(value) if isinstance(value, list) else str(value))
    node = anchor
    for _ in range(5):
        if not node.parent:
            break
        candidate = node.parent
        # Não mistura o conteúdo de cartões vizinhos: isso poderia atribuir
        # a classificação de um torneio a outro.
        if len(candidate.find_all("a", href=ID_RE)) > 1:
            break
        node = candidate
        bits.append(visible_text(node))
        for attr in ("aria-label", "title", "data-tier", "data-level", "class"):
            value = node.get(attr)
            if value:
                bits.append(" ".join(value) if isinstance(value, list) else str(value))
        if len(visible_text(node)) > 1200:
            break
    return compact(" ".join(bits), 5000)


def find_cards(soup):
    found = {}
    for anchor in soup.find_all("a", href=True):
        match = ID_RE.search(anchor["href"])
        if not match:
            continue
        tid = match.group(1)
        evidence = card_text(anchor)
        heading = anchor.find(["h1", "h2", "h3", "h4"])
        title = visible_text(heading) if heading else visible_text(anchor)
        tier_match = re.search(r"\b(gold|silver)\b", evidence, re.I)
        found[tid] = {
            "id": tid, "title": title or evidence[:140],
            "card_text": evidence,
            "tier": tier_match.group(1).lower() if tier_match else "",
        }
    return list(found.values())


def collect_listing():
    """Usa HTTP e navegador; rola a listagem para revelar cartões carregados sob demanda."""
    html_sources = []
    try:
        response = requests.get(LIST_URL, headers=HEADERS, timeout=TIMEOUT)
        if response.ok:
            html_sources.append(response.text)
    except requests.RequestException as exc:
        print(f"[AVISO] HTML inicial da listagem: {exc}")

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(user_agent=HEADERS["User-Agent"], locale="en-US")
        try:
            page.goto(LIST_URL, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(3500)
            for _ in range(7):
                page.mouse.wheel(0, 1400)
                page.wait_for_timeout(900)
            html_sources.append(page.content())
        finally:
            browser.close()

    cards = {}
    for raw in html_sources:
        soup = BeautifulSoup(raw, "html.parser")
        for card in find_cards(soup):
            previous = cards.get(card["id"], {})
            cards[card["id"]] = {**previous, **{k: v for k, v in card.items() if v}}
    return list(cards.values())


def normalize_region(value):
    upper = (value or "").strip().upper()
    if upper.startswith("SA") or "SOUTH AMERICA" in upper: return "SA"
    if upper.startswith("NA") or "NORTH AMERICA" in upper: return "NA"
    if upper.startswith(("EU", "EMEA")) or "EUROPE" in upper: return "EMEA"
    if upper.startswith(("APAC", "EA", "ASIA")) or "EAST ASIA" in upper: return "EA"
    return "ALL"


def json_shape(value):
    """Resumo estrutural sem gravar payloads, cookies, tokens ou dados de conta."""
    if isinstance(value, dict):
        out = {"type": "object", "keys": sorted(str(k)[:80] for k in value.keys())[:80]}
        for key in ("matches", "rounds", "bracket", "participants", "teams", "games", "results"):
            child = value.get(key)
            if isinstance(child, list):
                out[key + "_count"] = len(child)
                if child and isinstance(child[0], dict):
                    out[key + "_item_keys"] = sorted(str(k)[:80] for k in child[0].keys())[:60]
            elif isinstance(child, dict):
                out[key + "_keys"] = sorted(str(k)[:80] for k in child.keys())[:60]
        return out
    if isinstance(value, list):
        out = {"type": "array", "count": len(value)}
        if value and isinstance(value[0], dict):
            out["item_keys"] = sorted(str(k)[:80] for k in value[0].keys())[:60]
        return out
    return {"type": type(value).__name__}


def import_event(card, session, browser):
    url = f"{BASE}/tournaments/{card['id']}"
    html_sources, text_sources, json_sources = [], [], []
    public_json_responses = []
    seen_public_json = set()

    def capture_public_json(response):
        # Observa somente respostas GET JSON servidas pelo próprio domínio público
        # do Matcherino. Não usa cookies/sessões, não chama endpoints por conta própria
        # e não persiste o corpo das respostas.
        try:
            parsed = urlparse(response.url)
            host = (parsed.hostname or "").lower()
            if host != "matcherino.com" and not host.endswith(".matcherino.com"):
                return
            if response.request.method.upper() != "GET":
                return
            content_type = (response.headers.get("content-type") or "").lower()
            if "json" not in content_type:
                return
            path = parsed.path or "/"
            key = (path, response.status)
            if key in seen_public_json or len(public_json_responses) >= 40:
                return
            seen_public_json.add(key)
            payload = response.json()
            shape = json_shape(payload)
            public_json_responses.append({
                "path": path[:220],
                "status": int(response.status),
                "shape": shape,
            })
            print(
                "[MATCHERINO PUBLIC JSON] "
                + str(card["id"]) + " "
                + str(response.status) + " "
                + path[:180] + " "
                + json.dumps(shape, ensure_ascii=False, separators=(",", ":"))[:900]
            )
        except Exception:
            # Resposta binária, vazia ou já descartada: ignora sem interromper o importador.
            return
    # Método 1: resposta HTTP sem execução de JavaScript.
    try:
        response = session.get(url, headers=HEADERS, timeout=TIMEOUT)
        response.raise_for_status()
        html_sources.append(response.text)
    except requests.RequestException as exc:
        print(f"[AVISO] HTTP torneio {card['id']}: {exc}")

    # Método 2: navegador executando JavaScript e aguardando conteúdo dinâmico.
    page = browser.new_page(user_agent=HEADERS["User-Agent"], locale="en-US")
    page.on("response", capture_public_json)
    try:
        page.goto(url, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(2500)
        try:
            page.wait_for_load_state("networkidle", timeout=8000)
        except Exception:
            pass
        # Abas e seções expansíveis públicas: tenta revelar conteúdo sem enviar formulários.
        for button in page.locator("button").all()[:35]:
            try:
                label = (button.inner_text(timeout=500) or "").lower()
                if any(word in label for word in ("team", "match", "result", "bracket", "participant", "ban", "rule", "prize")):
                    button.click(timeout=700)
                    page.wait_for_timeout(150)
            except Exception:
                continue
        for _ in range(3):
            page.mouse.wheel(0, 1200)
            page.wait_for_timeout(350)
        html_sources.append(page.content())
        text_sources.append(page.locator("body").inner_text(timeout=5000))
    except Exception as exc:
        print(f"[AVISO] Playwright torneio {card['id']}: {exc}")
    finally:
        page.close()

    soups = [BeautifulSoup(raw, "html.parser") for raw in html_sources]
    text_sections, dom_sections, metadata, titles, tier_evidence = [], [], [], [], []
    for soup in soups:
        for node in soup(["script", "style", "noscript"]):
            if node.name != "script":
                node.decompose()
        raw_text = visible_text(soup)
        text_sections.append(extract_sections_from_text(raw_text))
        dom_sections.append(extract_dom_sections(soup))
        metadata.extend(meta_values(soup))
        titles.extend([visible_text(soup.find("h1"))] if soup.find("h1") else [])
        tier_evidence.extend([raw_text[:8000], " ".join(metadata)])
        json_sources.extend(json_scripts(soup))

    for raw_text in text_sources:
        text_sections.append(extract_sections_from_text(raw_text))
        tier_evidence.append(raw_text[:8000])

    structured = json_field_values(json_sources)
    sections = merge_candidates(*text_sections, *dom_sections, structured)
    title = choose(titles, 300) or card.get("title", "")
    if public_json_responses:
        print(
            f"[MATCHERINO JSON SUMMARY] {card['id']}: "
            f"{len(public_json_responses)} resposta(s) JSON pública(s) observada(s)."
        )

    # Tier só pode vir da listagem/cartão do próprio torneio. Procurar "Gold"
    # no corpo inteiro gera falsos positivos por nomes de mapas, regras ou outros eventos.
    evidence = " ".join([card.get("tier", ""), card.get("card_text", "")]).lower()
    tier_match = re.search(r"\b(gold|silver)\b", evidence)
    if not tier_match:
        return None

    # Metadados são uma fonte adicional, não substituem os leitores de seção.
    meta_text = " ".join(metadata)
    def field(key, limit):
        return choose(sections.get(key, []), limit)

    region = field("region", 100)
    if not region:
        match = re.search(r"\b(?:region)\s*[:：]\s*([^|,;]{2,60})", meta_text, re.I)
        region = compact(match.group(1), 100) if match else ""
    fmt = field("format", 100)
    date = field("date", 100)

    status_text = " ".join([visible_text(soup) for soup in soups] + text_sources)
    status = next((s for s in ("In Progress", "Live", "Finalized", "Cancelled", "Upcoming", "Registration Open")
                   if re.search(r"\b" + re.escape(s) + r"\b", status_text, re.I)), "Status não identificado")

    # Diagnóstico por campo: informa quais fontes encontraram cada conteúdo.
    sources = {}
    for key in FIELD_ALIASES:
        labels = []
        if any(x for source in text_sections if source.get(key) for x in source[key]): labels.append("texto")
        if any(x for source in dom_sections if source.get(key) for x in source[key]): labels.append("DOM")
        if structured.get(key): labels.append("JSON público")
        sources[key] = labels

    return {
        "id": card["id"], "title": title, "tier": tier_match.group(1).lower(),
        "status": status,
        "region": region or "Região não identificada",
        "region_code": normalize_region(region),
        "format": fmt, "date": date,
        "description": field("description", 1800),
        "rules": field("rules", 2200),
        "registration": field("registration", 1200),
        "check_in": field("check_in", 1000),
        "participants": field("participants", 1800),
        "teams": field("teams", 1800),
        "matches": field("matches", 2200),
        "bracket": field("bracket", 1800),
        "picks_bans": field("picks_bans", 1400),
        "prize_pool": field("prize_pool", 1000),
        "staff": field("staff", 1000),
        "field_sources": sources,
        "url": url, "source": "public_multilayer",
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
    # Remove do catálogo legado eventos sem classificação explícita.
    # Eles não podem continuar aparecendo como "Matcherino não identificado".
    known = {
        str(x.get("id")): x for x in old.get("events", [])
        if x.get("id") and str(x.get("tier", "")).strip().lower() in ("gold", "silver")
    }
    cards = collect_listing()
    if not cards:
        raise RuntimeError("Nenhum cartão de torneio foi encontrado por HTTP ou navegador; JSON anterior preservado.")

    imported = 0
    session = requests.Session()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            for card in cards:
                try:
                    event = import_event(card, session, browser)
                    if not event:
                        continue
                    previous = known.get(event["id"], {})
                    # Nunca apaga dados históricos com uma leitura parcial ou temporariamente vazia.
                    for key, value in previous.items():
                        if event.get(key) in ("", None, [], {}, "Região não identificada", "Status não identificado"):
                            event[key] = value
                    known[event["id"]] = {**previous, **event}
                    imported += 1
                    print(f"[OK] {event['title']} ({event['tier']})")
                    time.sleep(0.3)
                except Exception as exc:
                    print(f"[AVISO] Torneio {card['id']}: {exc}")
        finally:
            browser.close()

    result = {
        "version": 2,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "source": LIST_URL,
        "coverage_note": "Somente eventos com tier Gold ou Silver explícito no cartão público. Eventos sem classificação são descartados; campos ausentes não são inventados.",
        "events": sorted(
            (x for x in known.values() if str(x.get("tier", "")).strip().lower() in ("gold", "silver")),
            key=lambda x: (x.get("date", ""), x.get("title", "").lower()), reverse=True
        ),
    }
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(OUT)
    print(f"[FINAL] {imported} eventos atualizados nesta execução; {len(known)} preservados no catálogo.")


if __name__ == "__main__":
    main()
