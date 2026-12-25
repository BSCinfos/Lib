#!/usr/bin/env python3
"""Ponte entre a fila privada do Apps Script e o leitor BSCinfos."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
PENDING_FILE = ROOT / "data/times_privados_pendentes.json"
ACK_FILE = ROOT / "data/times_privados_confirmar.json"
REGISTRY_FILE = ROOT / "data/times_privados.json"
ALL_TEAMS_FILE = ROOT / "times_privados_todos.json"


def feed_config() -> tuple[str, str]:
    return (
        os.environ.get("PRIVATE_TEAMS_FEED_URL", "").strip(),
        os.environ.get("PRIVATE_TEAMS_FEED_TOKEN", "").strip(),
    )


def write_output(name: str, value: str) -> None:
    path = os.environ.get(name, "").strip()
    if path:
        with open(path, "a", encoding="utf-8") as handle:
            handle.write(value + "\n")


def baixar() -> int:
    url, token = feed_config()
    if not url or not token:
        PENDING_FILE.write_text("[]\n", encoding="utf-8")
        ACK_FILE.write_text("[]\n", encoding="utf-8")
        ALL_TEAMS_FILE.write_text("[]\n", encoding="utf-8")
        write_output("GITHUB_OUTPUT", "count=0")
        print("[PRIVADOS] Feed ainda não configurado; nenhuma solicitação baixada.")
        return 0

    response = requests.post(
        url,
        json={"action": "pending", "token": token},
        timeout=40,
    )
    response.raise_for_status()
    payload = response.json()
    if not payload.get("ok"):
        raise RuntimeError(payload.get("error") or "Apps Script recusou a leitura da fila.")
    items = payload.get("items") or []
    if not isinstance(items, list):
        raise RuntimeError("A fila do Apps Script retornou um formato inválido.")

    PENDING_FILE.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ACK_FILE.write_text(
        json.dumps([str(item.get("id", "")) for item in items if item.get("id")], ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    # A fila pendente continua controlando a execução imediata do leitor.
    # Em paralelo, baixa o cadastro completo para reparar registros já processados.
    try:
        full_response = requests.post(
            url,
            json={"action": "registry", "token": token},
            timeout=40,
        )
        full_response.raise_for_status()
        full_payload = full_response.json()
        full_items = full_payload.get("items") or []
        if not full_payload.get("ok") or not isinstance(full_items, list):
            raise RuntimeError(full_payload.get("error") or "Feed completo inválido.")
        ALL_TEAMS_FILE.write_text(
            json.dumps(full_items, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(f"[PRIVADOS] Cadastro completo recebido: {len(full_items)} time(s).")
    except Exception as error:
        ALL_TEAMS_FILE.write_text("[]\n", encoding="utf-8")
        print(f"[PRIVADOS] Aviso: não foi possível reconciliar a planilha completa: {error}")

    write_output("GITHUB_OUTPUT", f"count={len(items)}")
    print(f"[PRIVADOS] {len(items)} cadastro(s) aguardando leitura.")
    return len(items)


def importar() -> int:
    pending = json.loads(PENDING_FILE.read_text(encoding="utf-8")) if PENDING_FILE.exists() else []
    full_items = json.loads(ALL_TEAMS_FILE.read_text(encoding="utf-8")) if ALL_TEAMS_FILE.exists() else []
    if not isinstance(pending, list):
        raise RuntimeError("A fila pendente está inválida.")
    if not isinstance(full_items, list):
        raise RuntimeError("O cadastro completo está inválido.")

    # Prioriza os dados mais recentes da fila pendente, mas inclui também
    # os cadastros já processados que estejam ausentes do arquivo criptografado.
    by_id: dict[str, dict[str, Any]] = {}
    for source in (full_items, pending):
        for item in source:
            if not isinstance(item, dict):
                continue
            team_id = str(item.get("id") or "").strip()
            if not team_id:
                continue
            current = by_id.setdefault(team_id, {})
            current.update({key: value for key, value in item.items() if value not in (None, "")})
    items_to_import = list(by_id.values())
    if not items_to_import:
        items_to_import = pending

    registry = {"versao": 1, "times": []}
    if REGISTRY_FILE.exists():
        registry = json.loads(REGISTRY_FILE.read_text(encoding="utf-8"))
    if not isinstance(registry.get("times"), list):
        raise RuntimeError("data/times_privados.json está inválido.")

    teams: list[dict[str, Any]] = registry["times"]
    existing_by_id = {
        str(team.get("id") or team.get("id_time") or "").strip(): team
        for team in teams
        if str(team.get("id") or team.get("id_time") or "").strip()
    }
    ids = set(existing_by_id)
    tags = {}
    for team in teams:
        owner = str(team.get("owner") or "").strip().lower()
        team_id = str(team.get("id") or team.get("id_time") or "").strip()
        values = list(team.get("roster") or team.get("jogadores") or [])
        if team.get("anchor"):
            values.append(team["anchor"])
        for player in values:
            tag = str(player.get("tag") if isinstance(player, dict) else player).strip().upper()
            if tag and not tag.startswith("#"):
                tag = "#" + tag
            if tag:
                tags[tag] = (owner, team_id)

    added = 0
    registry_changed = False
    acknowledged = []
    for item in items_to_import:
        team_id = str(item.get("id") or "").strip()
        owner = str(item.get("owner") or "").strip().lower()
        name = str(item.get("nome") or "").strip()
        abbreviation = str(item.get("sigla") or "").strip().upper()
        anchor = str(item.get("anchor") or "").strip().upper()
        region = str(item.get("regiao") or "SA").strip().upper()
        created_at = str(item.get("createdAt") or "").strip()

        if not all([team_id, owner, name, abbreviation, anchor]):
            raise RuntimeError(f"Cadastro incompleto recebido da fila: {team_id or '(sem ID)'}.")
        if not anchor.startswith("#"):
            anchor = "#" + anchor
        if region not in {"SA", "NA", "EMEA", "EA", "CN"}:
            raise RuntimeError(f"Região inválida no cadastro {team_id}: {region}.")
        if team_id in ids:
            existing_team = existing_by_id.get(team_id)
            if existing_team is None:
                raise RuntimeError(f"Não foi possível localizar o time existente {team_id}.")
            existing_owner = str(existing_team.get("owner") or "").strip().lower()
            if existing_owner and existing_owner != owner:
                raise RuntimeError(f"O ID {team_id} aparece associado a dois logins diferentes.")
            updates = {
                "owner": owner,
                "nome": name,
                "sigla": abbreviation,
                "anchor": anchor,
                "regiao": region,
                "createdAt": created_at,
            }
            logo_url = str(item.get("logoUrl") or "").strip()
            if logo_url:
                updates["logo"] = logo_url
            for key, value in updates.items():
                if value and str(existing_team.get(key) or "") != str(value):
                    existing_team[key] = value
                    registry_changed = True
            previous = tags.get(anchor)
            if anchor and previous and previous != (owner, team_id):
                raise RuntimeError(
                    f"A tag {anchor} já pertence ao time {previous[1]} do login {previous[0]}."
                )
            if anchor:
                tags[anchor] = (owner, team_id)
            acknowledged.append(team_id)
            continue

        previous = tags.get(anchor)
        if previous and previous != (owner, team_id):
            raise RuntimeError(
                f"A tag {anchor} já pertence ao time {previous[1]} do login {previous[0]}."
            )

        teams.append({
            "id": team_id,
            "nome": name,
            "owner": owner,
            "regiao": region,
            "anchor": anchor,
            "sigla": abbreviation,
            "createdAt": created_at,
            "logo": str(item.get("logoUrl") or ""),
            "roster": [{"tag": anchor, "name": anchor}],
            "status_leitura": "AGUARDANDO PRIMEIRA LEITURA",
        })
        ids.add(team_id)
        existing_by_id[team_id] = teams[-1]
        tags[anchor] = (owner, team_id)
        acknowledged.append(team_id)
        added += 1
        registry_changed = True

    registry["versao"] = max(1, int(registry.get("versao") or 1))
    REGISTRY_FILE.write_text(json.dumps(registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if registry_changed:
        marker = Path("/tmp/bscinfos-bot/registro_privado_alterado")
        marker.parent.mkdir(parents=True, exist_ok=True)
        marker.write_text("1", encoding="utf-8")
    ACK_FILE.write_text(json.dumps(acknowledged, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[PRIVADOS] {added} novo(s) time(s) adicionado(s) ao times_privados.json.")
    return added


def confirmar() -> int:
    url, token = feed_config()
    if not url or not token or not ACK_FILE.exists():
        print("[PRIVADOS] Sem confirmação pendente.")
        return 0
    ids = json.loads(ACK_FILE.read_text(encoding="utf-8"))
    if not ids:
        print("[PRIVADOS] Nenhum cadastro para confirmar.")
        return 0

    response = requests.post(
        url,
        json={"action": "ack", "token": token, "ids": ids},
        timeout=40,
    )
    response.raise_for_status()
    payload = response.json()
    if not payload.get("ok"):
        raise RuntimeError(payload.get("error") or "Não foi possível confirmar a fila.")
    print(f"[PRIVADOS] {payload.get('acked', 0)} cadastro(s) confirmados no Apps Script.")
    return int(payload.get("acked", 0))


def main() -> None:
    if len(sys.argv) != 2 or sys.argv[1] not in {"baixar", "importar", "confirmar"}:
        raise SystemExit("Uso: python scripts/bridge_times_privados.py baixar|importar|confirmar")
    {"baixar": baixar, "importar": importar, "confirmar": confirmar}[sys.argv[1]]()


if __name__ == "__main__":
    main()
