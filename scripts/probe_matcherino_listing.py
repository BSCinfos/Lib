#!/usr/bin/env python3
from __future__ import annotations
import json
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

URL = "https://matcherino.com/supercell?gameId=122"

def shape(value):
    if isinstance(value, dict):
        out = {"type":"object","keys":sorted(str(k) for k in value.keys())[:100]}
        for key, child in value.items():
            if isinstance(child, (list,dict)):
                out[str(key)] = shape(child)
        return out
    if isinstance(value, list):
        out = {"type":"array","count":len(value)}
        if value and isinstance(value[0], dict):
            out["item_keys"] = sorted(str(k) for k in value[0].keys())[:100]
            samples=[]
            for item in value[:3]:
                samples.append({k:item.get(k) for k in ("id","name","title","region","regionId","gameRegion","tier","bountyId","url") if k in item})
            out["samples"] = samples
        return out
    return {"type":type(value).__name__}

def main():
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        page=browser.new_page(locale="en-US")
        seen=set()
        def response_handler(response):
            try:
                parsed=urlparse(response.url)
                host=(parsed.hostname or "").lower()
                if host!="matcherino.com" and not host.endswith(".matcherino.com"):return
                if response.request.method.upper()!="GET":return
                path=parsed.path or "/"
                if "oauth" in path.lower() or "auth" in path.lower():return
                if "json" not in (response.headers.get("content-type") or "").lower():return
                key=(path,tuple(sorted(parse_qs(parsed.query).keys())),response.status)
                if key in seen:return
                seen.add(key)
                payload=response.json()
                print("[LISTING JSON] "+json.dumps({
                    "path":path,"query_keys":list(key[1]),"status":response.status,
                    "shape":shape(payload)
                },ensure_ascii=False,separators=(",",":"))[:16000])
            except Exception:return
        page.on("response",response_handler)
        try:
            page.goto(URL,wait_until="domcontentloaded",timeout=60000)
            page.wait_for_timeout(5000)
            for _ in range(10):
                page.mouse.wheel(0,1600)
                page.wait_for_timeout(650)
            try:page.wait_for_load_state("networkidle",timeout=4000)
            except Exception:pass
            print("[LISTING DONE] title="+page.title()+" responses="+str(len(seen)))
        finally:browser.close()

if __name__=="__main__":main()
