#!/usr/bin/env python3
import json
import os
from pathlib import Path

def read(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except Exception:
        return {}

events = read("data/api/matcherino_public.json")
brackets = read("data/api/matcherino_brackets.json")
regions = ("SA", "EMEA", "NA", "EA", "CN")
event_counts = events.get("region_counts") or {}
bracket_counts = brackets.get("region_counts") or {}
lines = [
    "## Matcherino — torneios encontrados por região",
    "",
    "| Região | Torneios encontrados | Brackets armazenados | Partidas disputadas | Bans públicos |",
    "|---|---:|---:|---:|---:|",
]
for region in regions:
    e = int(event_counts.get(region, 0) or 0)
    b = int(bracket_counts.get(region, 0) or 0)
    matches = 0
    bans = 0
    for tournament in brackets.get("tournaments", []):
        if str(tournament.get("region_code") or "ALL").upper() != region:
            continue
        counts = tournament.get("counts") or {}
        matches += int(counts.get("played_matches", 0) or 0)
        bans += int(counts.get("bans", 0) or 0)
    print(f"[MATCHERINO_REGION] {region} | eventos={e} | torneios_com_bracket={b} | partidas={matches} | bans={bans}")
    lines.append(f"| {region} | {e} | {b} | {matches} | {bans} |")

lines += [
    "",
    f"Eventos ativos no último scan: **{int(events.get('current_discovered', 0) or 0)}**.",
    f"Eventos mantidos no catálogo: **{int(events.get('total_events', 0) or 0)}**.",
    f"Brackets armazenados: **{int(brackets.get('total_tournaments', 0) or 0)}**.",
    "Última leitura: " + str(events.get("updated_at") or "não disponível"),
]
summary_path = os.getenv("GITHUB_STEP_SUMMARY")
if summary_path:
    with open(summary_path, "a", encoding="utf-8") as handle:
        handle.write("\n".join(lines) + "\n")
