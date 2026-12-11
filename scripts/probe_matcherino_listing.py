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
                body = payload.get("body") if isinstance(payload,dict) else payload
                extra = {}
                if path.endswith("/events/search") and isinstance(body,dict):
                    contents = body.get("contents") or []
                    extra = {
                        "page":body.get("query",{}).get("page"),
                        "page_count":body.get("pageCount"),
                        "item_count":body.get("itemCount"),
                        "next":body.get("links",{}).get("next"),
                        "event_samples":[{
                            k:item.get(k) for k in (
                                "id","title","gameId","gameRegionId","gameModeId",
                                "startAt","endAt","status","rules","description",
                                "totalGoldRewardPayout","totalBalance","heroImg",
                                "thumbnailImg","bracketIds","bracketKind","bracketStatus",
                                "bracketSize","bracketEntrants","regionRequired","meta"
                            ) if k in item
                        } for item in contents[:3] if isinstance(item,dict)]
                    }
                if path.endswith("/games/regions") and isinstance(body,list):
                    extra = {"regions":[{k:item.get(k) for k in ("id","name","slug","code","gameId") if k in item} for item in body]}
                print("[LISTING JSON] "+json.dumps({
                    "path":path,"query":{k:v for k,v in parse_qs(parsed.query).items() if k.lower() not in {"token","auth","authorization"}},
                    "status":response.status,"shape":shape(payload),**extra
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
            # Detalhe de torneio público também carrega o catálogo global de regiões.
            try:
                page.goto("https://matcherino.com/tournaments/217207",wait_until="domcontentloaded",timeout=60000)
                page.wait_for_timeout(3500)
                try:page.wait_for_load_state("networkidle",timeout=4000)
                except Exception:pass
                print("[DETAIL DONE] title="+page.title()+" responses="+str(len(seen)))
            except Exception as exc:
                print("[DETAIL WARN] "+str(exc)[:250])
        finally:browser.close()

if __name__=="__main__":main()
