#!/usr/bin/env python3
"""Baixa os rosters públicos aprovados pelo ADMIN no Apps Script."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

import requests

FEED_URL = os.environ.get("PRIVATE_TEAMS_FEED_URL", "").strip()
FEED_TOKEN = os.environ.get("PRIVATE_TEAMS_FEED_TOKEN", "").strip()
OUTPUT = Path("data/rosters_registrados.json")
REGIONS = {"SA", "NA", "EMEA", "EA", "CN"}


def normalizar_tag(value: object) -> str:
    tag = str(value or "").strip().upper()
    if not tag:
        return ""
    return tag if tag.startswith("#") else "#" + tag


def salvar_registro(result: dict) -> dict:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUTPUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(OUTPUT)
    return result


def carregar_registro() -> dict:
    if not FEED_URL or not FEED_TOKEN:
        if OUTPUT.exists():
            print("[ROSTERS] Feed não configurado; preservando o cadastro existente.")
            return json.loads(OUTPUT.read_text(encoding="utf-8"))
        print("[ROSTERS] Feed ainda não configurado; nenhum roster novo.")
        return salvar_registro({"version": 1, "source": "BSCinfos ADMIN roster registry", "total": 0, "teams": []})

    response = requests.post(
        FEED_URL,
        data=json.dumps({"action": "rostersRegistry", "token": FEED_TOKEN}),
        headers={"Content-Type": "text/plain;charset=utf-8"},
        timeout=35,
    )
    response.raise_for_status()
    payload = response.json()
    if not payload.get("ok"):
        error = str(payload.get("error") or "Falha ao ler rosters públicos no Apps Script.")
        # O deploy antigo do Apps Script ainda não conhece a ação nova.
        # Preserve o último snapshot até que o ADMIN publique uma nova versão.
        if "ação inválida" in error.lower() or "acao invalida" in error.lower():
            if OUTPUT.exists():
                print("[ROSTERS] Apps Script ainda não foi atualizado; preservando o roster atual.")
                return json.loads(OUTPUT.read_text(encoding="utf-8"))
            print("[ROSTERS] Apps Script ainda não foi atualizado; iniciando sem rosters registrados.")
            return salvar_registro({"version": 1, "source": "BSCinfos ADMIN roster registry", "total": 0, "teams": []})
        raise RuntimeError(error)

    by_key: dict[str, dict] = {}
    tag_owner: dict[str, str] = {}
    for raw in payload.get("items") or []:
        team_id = re.sub(r"[^A-Z0-9_-]", "", str(raw.get("id") or "").strip().upper())[:24]
        name = str(raw.get("nome") or "").strip()[:70]
        region = str(raw.get("regiao") or "").strip().upper()
        players_raw = raw.get("jogadores") or []
        if not team_id or not name or region not in REGIONS or len(players_raw) != 3:
            continue

        players = []
        seen = set()
        for player in players_raw:
            tag = normalizar_tag(player.get("tag") if isinstance(player, dict) else player)
            nick = str(
                (player.get("name") or player.get("nick") or player.get("nome"))
                if isinstance(player, dict) else ""
            ).strip()[:40]
            if not tag or not re.fullmatch(r"#[A-Z0-9]{3,15}", tag) or not nick:
                raise RuntimeError(f"Roster inválido em {region}/{team_id}: jogador sem tag ou nick válido.")
            if tag in seen:
                raise RuntimeError(f"Tag repetida no roster {region}/{team_id}: {tag}.")
            seen.add(tag)
            previous = tag_owner.get(tag)
            key = f"{region}::{team_id}"
            if previous and previous != key:
                raise RuntimeError(f"A tag {tag} aparece em dois rosters: {previous} e {key}.")
            tag_owner[tag] = key
            players.append({"tag": tag, "name": nick})

        key = f"{region}::{team_id}"
        by_key[key] = {
            "id": team_id,
            "nome": name,
            "regiao": region,
            "jogadores": players,
            "updated_at": str(raw.get("updated_at") or ""),
        }

    result = {
        "version": 1,
        "source": "BSCinfos ADMIN roster registry",
        "total": len(by_key),
        "teams": sorted(by_key.values(), key=lambda item: (item["regiao"], item["nome"].casefold(), item["id"])),
    }
    salvar_registro(result)
    print(f"[ROSTERS] {len(by_key)} roster(s) público(s) sincronizado(s).")
    return result


if __name__ == "__main__":
    carregar_registro()
