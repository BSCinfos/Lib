#!/usr/bin/env python3
"""Inspeciona somente o formato das respostas JSON públicas de bracket do Matcherino.

Não grava corpos das respostas, credenciais, cookies, tokens ou dados pessoais.
A finalidade é validar o esquema antes de normalizar o bracket na API BSCinfos.
"""
from __future__ import annotations

import json
import os
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

BASE = "https://matcherino.com"
DEFAULT_IDS = ["207733", "216265", "228095"]


def summarize(value, depth=0):
    if depth >= 5:
        return {"type": type(value).__name__}
    if isinstance(value, dict):
        result = {"type": "object", "keys": sorted(str(k)[:80] for k in value.keys())[:100]}
        for key, child in value.items():
            if isinstance(child, list):
                item = {
                    "type": "array",
                    "count": len(child),
                }
                if child:
                    item["first_item"] = summarize(child[0], depth + 1)
                result[str(key)[:80]] = item
            elif isinstance(child, dict):
                result[str(key)[:80]] = summarize(child, depth + 1)
        return result
    if isinstance(value, list):
        result = {"type": "array", "count": len(value)}
        if value:
            result["first_item"] = summarize(value[0], depth + 1)
        return result
    return {"type": type(value).__name__}


def main() -> None:
    ids = [x.strip() for x in os.getenv("MATCHERINO_PROBE_IDS", ",".join(DEFAULT_IDS)).split(",") if x.strip()]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            for tournament_id in ids[:5]:
                print(f"[BRACKET PROBE] torneio={tournament_id}")
                page = browser.new_page(locale="en-US")
                seen = set()

                def on_response(response):
                    try:
                        parsed = urlparse(response.url)
                        host = (parsed.hostname or "").lower()
                        if host != "matcherino.com" and not host.endswith(".matcherino.com"):
                            return
                        if response.request.method.upper() != "GET":
                            return
                        path = parsed.path or "/"
                        # Não acessa nem registra endpoints de autenticação.
                        if path.endswith("/oauth2/token") or "oauth" in path.lower():
                            return
                        if not (path.rstrip("/").endswith("/brackets") or
                                path.rstrip("/").endswith("/brackets/standings")):
                            return
                        if "json" not in (response.headers.get("content-type") or "").lower():
                            return
                        query_keys = sorted(parse_qs(parsed.query).keys())
                        key = (path, tuple(query_keys), response.status)
                        if key in seen:
                            return
                        seen.add(key)
                        payload = response.json()
                        body = payload.get("body") if isinstance(payload, dict) and "body" in payload else payload
                        print("[BRACKET JSON SHAPE] " + json.dumps({
                            "tournament": tournament_id,
                            "path": path,
                            "status": response.status,
                            "query_keys": query_keys,
                            "response": summarize(payload),
                            "body": summarize(body),
                        }, ensure_ascii=False, separators=(",", ":"))[:12000])
                    except Exception:
                        return

                page.on("response", on_response)
                try:
                    page.goto(f"{BASE}/tournaments/{tournament_id}",
                              wait_until="domcontentloaded", timeout=60000)
                    page.wait_for_timeout(5000)
                    try:
                        page.wait_for_load_state("networkidle", timeout=5000)
                    except Exception:
                        pass
                    print(f"[BRACKET PROBE DONE] torneio={tournament_id} title={page.title()[:140]!r} responses={len(seen)}")
                except Exception as exc:
                    print(f"[BRACKET PROBE WARN] torneio={tournament_id}: {str(exc)[:300]}")
                finally:
                    page.close()
        finally:
            browser.close()


if __name__ == "__main__":
    main()
