"""Armazenamento segmentado do histórico bruto de estatísticas Matcherino.

Cada parte permanece abaixo do limite configurado; o manifesto é publicado por último
para que o navegador sempre encontre uma lista completa de arquivos.
"""
from __future__ import annotations

import json
import os
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

BASE_NAME = "matcherino_player_stats"
LEGACY_NAME = f"{BASE_NAME}.json"
INDEX_NAME = f"{BASE_NAME}_index.json"
DEFAULT_MAX_BYTES = 95 * 1024 * 1024
SHARD_RE = re.compile(rf"^{re.escape(BASE_NAME)}(\d+)\.json$")


def _json_bytes(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def _read_payload(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise RuntimeError(f"JSON Matcherino inválido em {path}: {exc}") from exc
    if not isinstance(value, dict):
        raise RuntimeError(f"Formato inesperado em {path}: era esperado um objeto JSON.")
    return value


def _discover_shards(api_dir: Path) -> list[Path]:
    found = []
    for path in api_dir.glob(f"{BASE_NAME}[0-9]*.json"):
        match = SHARD_RE.fullmatch(path.name)
        if match and path.is_file():
            found.append((int(match.group(1)), path))
    return [path for _, path in sorted(found, key=lambda item: item[0])]


def read_matcherino_stats(api_dir: str | Path) -> dict[str, Any]:
    """Lê todas as partes, respeitando o manifesto e aceitando o JSON legado."""
    api_dir = Path(api_dir)
    manifest_path = api_dir / INDEX_NAME
    legacy_path = api_dir / LEGACY_NAME
    shard_paths: list[Path] = []

    if manifest_path.is_file():
        manifest = _read_payload(manifest_path)
        listed = manifest.get("files")
        if isinstance(listed, list) and listed:
            for item in listed:
                filename = str(item or "")
                if not SHARD_RE.fullmatch(filename):
                    raise RuntimeError(f"Nome de parte inválido no índice Matcherino: {filename!r}")
                path = api_dir / filename
                if not path.is_file():
                    raise RuntimeError(f"Parte Matcherino indicada no índice não encontrada: {path}")
                shard_paths.append(path)
        else:
            shard_paths = _discover_shards(api_dir)
    else:
        shard_paths = _discover_shards(api_dir)

    records: list[dict[str, Any]] = []
    metadata: dict[str, Any] = {}

    # Mantém também o arquivo legado se uma migração anterior foi interrompida.
    if legacy_path.is_file():
        legacy = _read_payload(legacy_path)
        metadata.update({key: value for key, value in legacy.items() if key != "records"})
        legacy_records = legacy.get("records")
        if isinstance(legacy_records, list):
            records.extend(row for row in legacy_records if isinstance(row, dict))

    for path in shard_paths:
        payload = _read_payload(path)
        metadata.update({key: value for key, value in payload.items()
                         if key not in {"records", "part", "total_parts", "part_records"}})
        rows = payload.get("records")
        if not isinstance(rows, list):
            raise RuntimeError(f"A parte Matcherino não contém uma lista 'records': {path}")
        records.extend(row for row in rows if isinstance(row, dict))

    metadata.update({
        "version": 1,
        "total_records": len(records),
        "records": records,
    })
    return metadata


def merge_matcherino_stats(old_rows: list[Any] | None,
                           new_rows: list[Any] | None) -> list[dict[str, Any]]:
    """Mescla registros repetidos, dando prioridade aos campos não vazios da leitura nova."""
    merged: dict[tuple[str, ...], dict[str, Any]] = {}
    key_fields = ("id_partida", "game_number", "set_number", "tag", "brawler")

    for row in list(old_rows or []) + list(new_rows or []):
        if not isinstance(row, dict):
            continue
        key = tuple(str(row.get(field) or "") for field in key_fields)
        if key not in merged:
            merged[key] = dict(row)
            continue
        for field, value in row.items():
            if value is not None and value != "":
                merged[key][field] = value
    return list(merged.values())


def cleanup_legacy_data_paths() -> dict[str, int]:
    """Move/remove legacy top-level data paths after the canonical data/ copies exist.

    This also cleans stale files left by older workflow runs that still wrote to
    the former root/ and api/ locations. Existing canonical files always win.
    """
    moved = 0
    removed = 0
    data_root = Path("data")
    data_api = data_root / "api"

    # API payloads used to live in api/, while api/analytics-v1.js remains code.
    legacy_api = Path("api")
    if legacy_api.exists():
        candidates = [
            path for path in legacy_api.rglob("*")
            if path.is_file() and path.suffix.lower() in {".json", ".csv", ".enc", ".txt"}
        ]
        for source in candidates:
            target = data_api / source.relative_to(legacy_api)
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.exists():
                source.unlink()
                removed += 1
            else:
                source.replace(target)
                moved += 1
        for directory in sorted(
            (path for path in legacy_api.rglob("*") if path.is_dir()),
            key=lambda path: len(path.parts),
            reverse=True,
        ):
            try:
                directory.rmdir()
            except OSError:
                pass

    # Legacy root-level JSON/CSV/ENC files are data; source and documentation files
    # use other extensions and are not touched.
    for source in Path(".").iterdir():
        if not source.is_file() or source.suffix.lower() not in {".json", ".csv", ".enc"}:
            continue
        target = data_root / source.name
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            source.unlink()
            removed += 1
        else:
            source.replace(target)
            moved += 1

    return {"moved": moved, "removed_duplicates": removed}



def _brawler_slug(value: Any) -> str:
    raw = unicodedata.normalize("NFD", str(value or "").strip())
    ascii_name = raw.encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]", "", ascii_name)


def write_matcherino_brawler_matchups(
    api_dir: str | Path,
    records: list[dict[str, Any]],
    max_bytes: int | None = None,
) -> dict[str, Any]:
    """Write one small matchup data file per Brawler plus a compact lookup index."""
    api_dir = Path(api_dir)
    api_dir.mkdir(parents=True, exist_ok=True)

    if max_bytes is None:
        try:
            max_bytes = int(os.environ.get("BSC_MATCHERINO_STATS_MAX_BYTES", DEFAULT_MAX_BYTES))
        except (TypeError, ValueError):
            max_bytes = DEFAULT_MAX_BYTES
    if max_bytes < 1024:
        raise ValueError("BSC_MATCHERINO_STATS_MAX_BYTES deve ser de pelo menos 1024 bytes.")

    updated_at = datetime.now(timezone.utc).isoformat()
    grouped: dict[str, dict[str, Any]] = {}
    for row in records or []:
        if not isinstance(row, dict):
            continue
        name = str(row.get("brawler") or "").strip()
        slug = _brawler_slug(name)
        if not slug:
            continue
        group = grouped.setdefault(slug, {"name": name, "records": []})
        group["records"].append(row)

    index_brawlers: dict[str, Any] = {}
    keep_files: set[str] = set()
    total_written = 0

    for slug, group in sorted(grouped.items()):
        brawler_name = group["name"]
        rows = group["records"]
        template = {
            "version": 1,
            "updated_at": updated_at,
            "brawler": brawler_name,
            "part": 999999999,
            "total_parts": 999999999,
            "total_records": 999999999,
            "records": [],
        }
        overhead = len(_json_bytes(template)) - len(b"[]")
        encoded_rows = [
            json.dumps(row, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            for row in rows
        ]

        chunks: list[list[dict[str, Any]]] = []
        current: list[dict[str, Any]] = []
        used = overhead
        for row, encoded in zip(rows, encoded_rows):
            addition = len(encoded) + (1 if current else 0)
            if current and used + addition > max_bytes:
                chunks.append(current)
                current = []
                used = overhead
                addition = len(encoded)
            if used + addition > max_bytes:
                raise ValueError(
                    f"Um único registro de confronto de {brawler_name} excede "
                    f"o limite por arquivo ({len(encoded) + overhead} > {max_bytes} bytes)."
                )
            current.append(row)
            used += addition
        if current or not chunks:
            chunks.append(current)

        filenames: list[str] = []
        for part_number, chunk in enumerate(chunks, start=1):
            suffix = "" if len(chunks) == 1 else f"_{part_number}"
            filename = f"matcherino_brawler_matchups_{slug}{suffix}.json"
            payload = {
                "version": 1,
                "updated_at": updated_at,
                "brawler": brawler_name,
                "part": part_number,
                "total_parts": len(chunks),
                "total_records": len(rows),
                "records": chunk,
            }
            data = _json_bytes(payload)
            if len(data) > max_bytes:
                raise ValueError(
                    f"O arquivo {filename} excedeu o limite: {len(data)} > {max_bytes} bytes."
                )
            target = api_dir / filename
            temporary = target.with_suffix(target.suffix + ".tmp")
            temporary.write_bytes(data)
            temporary.replace(target)
            filenames.append(filename)
            keep_files.add(filename)
            total_written += len(chunk)

        index_brawlers[slug] = {
            "name": brawler_name,
            "files": filenames,
            "total_records": len(rows),
        }

    index = {
        "version": 1,
        "updated_at": updated_at,
        "source": "Matcherino public player reports · Brawler-vs-Brawler builds",
        "total_records": total_written,
        "total_brawlers": len(index_brawlers),
        "brawlers": index_brawlers,
    }
    index_path = api_dir / "matcherino_brawler_matchups_index.json"
    temporary_index = index_path.with_suffix(index_path.suffix + ".tmp")
    temporary_index.write_bytes(_json_bytes(index))
    temporary_index.replace(index_path)

    # Remove versões antigas/partes excedentes somente depois que o índice novo está pronto.
    for stale in api_dir.glob("matcherino_brawler_matchups_*.json"):
        if stale.name != index_path.name and stale.name not in keep_files:
            stale.unlink()
    legacy = api_dir / "matcherino_brawler_matchups.json"
    if legacy.exists():
        legacy.unlink()

    return index

def write_matcherino_stats(api_dir: str | Path, payload: dict[str, Any],
                           max_bytes: int | None = None) -> dict[str, Any]:
    """Grava matcherino_player_stats1.json, ... e o índice que enumera as partes."""
    api_dir = Path(api_dir)
    api_dir.mkdir(parents=True, exist_ok=True)

    if max_bytes is None:
        try:
            max_bytes = int(os.environ.get("BSC_MATCHERINO_STATS_MAX_BYTES", DEFAULT_MAX_BYTES))
        except (TypeError, ValueError):
            max_bytes = DEFAULT_MAX_BYTES
    if max_bytes < 1024:
        raise ValueError("BSC_MATCHERINO_STATS_MAX_BYTES deve ser de pelo menos 1024 bytes.")

    records = [row for row in (payload.get("records") or []) if isinstance(row, dict)]
    updated_at = str(payload.get("updated_at") or datetime.now(timezone.utc).isoformat())
    source = str(payload.get("source") or "Matcherino public player statistics")

    # A estimativa usa números de metadados com nove dígitos para reservar uma
    # margem segura; a serialização final é validada antes de qualquer publicação.
    template = {
        "version": 1,
        "updated_at": updated_at,
        "source": source,
        "part": 999999999,
        "total_parts": 999999999,
        "total_records": 999999999,
        "part_records": 999999999,
        "records": [],
    }
    overhead = len(_json_bytes(template)) - len(b"[]")
    encoded_rows = [json.dumps(row, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
                    for row in records]

    chunks: list[list[dict[str, Any]]] = []
    current: list[dict[str, Any]] = []
    used = overhead
    for row, encoded in zip(records, encoded_rows):
        addition = len(encoded) + (1 if current else 0)
        if current and used + addition > max_bytes:
            chunks.append(current)
            current = []
            used = overhead
            addition = len(encoded)
        if used + addition > max_bytes:
            raise ValueError(
                "Um único registro Matcherino excede o limite por arquivo "
                f"({len(encoded) + overhead} > {max_bytes} bytes)."
            )
        current.append(row)
        used += addition

    if current or not chunks:
        chunks.append(current)

    filenames: list[str] = []
    max_written = 0
    for part_number, chunk in enumerate(chunks, start=1):
        filename = f"{BASE_NAME}{part_number}.json"
        shard_payload = {
            "version": 1,
            "updated_at": updated_at,
            "source": source,
            "part": part_number,
            "total_parts": len(chunks),
            "total_records": len(records),
            "part_records": len(chunk),
            "records": chunk,
        }
        data = _json_bytes(shard_payload)
        if len(data) > max_bytes:
            raise ValueError(
                f"A parte {filename} excedeu o limite: {len(data)} > {max_bytes} bytes."
            )
        path = api_dir / filename
        temporary = path.with_suffix(path.suffix + ".tmp")
        temporary.write_bytes(data)
        temporary.replace(path)
        filenames.append(filename)
        max_written = max(max_written, len(data))

    manifest = {
        "version": 1,
        "updated_at": updated_at,
        "base_name": BASE_NAME,
        "files": filenames,
        "total_files": len(filenames),
        "total_records": len(records),
        "max_file_bytes": max_bytes,
        "largest_file_bytes": max_written,
    }
    manifest_path = api_dir / INDEX_NAME
    temporary_manifest = manifest_path.with_suffix(manifest_path.suffix + ".tmp")
    temporary_manifest.write_bytes(_json_bytes(manifest))
    temporary_manifest.replace(manifest_path)

    # O índice já aponta para todas as partes novas; agora é seguro retirar
    # partes antigas excedentes e o nome legado sem sufixo.
    keep = set(filenames)
    for stale in _discover_shards(api_dir):
        if stale.name not in keep:
            stale.unlink()
    legacy_path = api_dir / LEGACY_NAME
    if legacy_path.exists():
        legacy_path.unlink()

    cleanup = cleanup_legacy_data_paths()
    if cleanup["moved"] or cleanup["removed_duplicates"]:
        print(
            "[DATA] Caminhos antigos eliminados: "
            f"{cleanup['moved']} movidos, "
            f"{cleanup['removed_duplicates']} duplicados removidos."
        )

    return manifest
