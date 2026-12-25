#!/usr/bin/env python3
"""Gera um catálogo pequeno de mapas mais jogados a partir do histórico público.

O arquivo final não contém dados de jogadores, apenas contagens agregadas por
modo/mapa. O CSV em texto puro permanece somente no runner do GitHub Actions.
"""
from __future__ import annotations

import csv
import json
from collections import defaultdict
from pathlib import Path

SOURCE = Path("data/historico_bruto.csv")
DESTINATION = Path("data/api/map_rankings.json")


def main() -> None:
    if not SOURCE.is_file():
        raise SystemExit(f"Histórico não encontrado: {SOURCE}")

    counts: dict[str, dict[str, object]] = {}
    seen_match_ids: set[str] = set()

    with SOURCE.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        required = {"id_partida", "modo", "mapa"}
        headers = set(reader.fieldnames or [])
        missing = required - headers
        if missing:
            raise SystemExit("Colunas ausentes no histórico: " + ", ".join(sorted(missing)))

        for row in reader:
            match_id = str(row.get("id_partida") or "").strip()
            mode = str(row.get("modo") or "").strip()
            map_name = str(row.get("mapa") or "").strip()
            if not match_id or not mode or not map_name:
                continue
            if mode.casefold() in {"unknown", "desconhecido", "none"}:
                continue
            if map_name.casefold() in {"unknown", "desconhecido", "none"}:
                continue
            # O CSV possui várias linhas por partida (normalmente uma por jogador).
            if match_id in seen_match_ids:
                continue
            seen_match_ids.add(match_id)

            mode_entry = counts.setdefault(mode, {"total": 0, "maps": defaultdict(int)})
            mode_entry["total"] = int(mode_entry["total"]) + 1
            maps = mode_entry["maps"]
            maps[map_name] += 1

    modes = []
    for mode_name, entry in counts.items():
        maps = [
            {"name": map_name, "games": int(games)}
            for map_name, games in entry["maps"].items()
        ]
        maps.sort(key=lambda item: (-item["games"], item["name"].casefold()))
        modes.append({
            "name": mode_name,
            "total": int(entry["total"]),
            "topMaps": maps[:3],
        })

    modes.sort(key=lambda item: (-item["total"], item["name"].casefold()))
    payload = {
        "version": 1,
        "totalMatches": len(seen_match_ids),
        "modes": modes,
    }

    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
    DESTINATION.write_text(encoded, encoding="utf-8")
    # Espelho na raiz para clientes do GitHub Pages com problemas ao servir /data/api/.
    ROOT_MIRROR = Path("data/map_rankings.json")
    ROOT_MIRROR.write_text(encoded, encoding="utf-8")
    print(
        f"[MAP RANKINGS] {payload['totalMatches']} partidas · "
        f"{len(modes)} modos · catálogo {len(encoded)} bytes."
    )


if __name__ == "__main__":
    main()
