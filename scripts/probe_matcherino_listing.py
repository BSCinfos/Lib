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
            # Regiões exibidas no seletor da interface pública.
            selects = page.locator("select").evaluate_all("""els => els.map(el => ({
              name: el.name, id: el.id, aria: el.getAttribute('aria-label'),
              options: Array.from(el.options).map(o => ({value:o.value,text:o.textContent.trim()}))
            }))""")
            print("[REGION SELECTORS] "+json.dumps(selects,ensure_ascii=False)[:12000])
            # Consulta aberta sem o filtro featured: paginação real do catálogo Brawl Stars.
            query = "game=122&orgId=1180&page=0&pageSize=100&sort=startAt%2Cdesc&type=tournament"
            try:
                response = page.request.get("https://matcherino.com/__api/events/search?"+query, timeout=30000)
                payload = response.json()
                body = payload.get("body",{}) if isinstance(payload,dict) else {}
                contents = body.get("contents",[]) if isinstance(body,dict) else []
                region_counts = {}
                for item in contents:
                    rid = str(item.get("gameRegionId") or "null")
                    region_counts[rid] = region_counts.get(rid,0)+1
                print("[UNFILTERED SEARCH] "+json.dumps({
                    "status":response.status,
                    "itemCount":body.get("itemCount") if isinstance(body,dict) else None,
                    "pageCount":body.get("pageCount") if isinstance(body,dict) else None,
                    "count":len(contents),"regionCounts":region_counts,
                    "events":[{k:item.get(k) for k in ("id","title","gameRegionId","startAt","status","totalGoldRewardPayout","bracketIds","heroImg","thumbnailImg","rules","description")} for item in contents[:12]]
                },ensure_ascii=False)[:26000])
            except Exception as error:
                print("[UNFILTERED SEARCH ERROR] "+str(error)[:500])
            # Compara busca ativa global e a listagem Supercell (ambas públicas).
            for name, query in (
                ("active_global", "game=122&page=0&pageSize=100&sort=startAt%2Cdesc&type=tournament&status=ready%2Cin-progress"),
                ("active_supercell", "game=122&orgId=1180&page=0&pageSize=100&sort=startAt%2Cdesc&type=tournament&status=ready%2Cin-progress"),
                ("live_global", "game=122&page=0&pageSize=100&sort=startAt%2Cdesc&type=tournament&status=in-progress"),
                ("closed_global", "game=122&page=0&pageSize=100&sort=startAt%2Cdesc&type=tournament&status=closed")
            ):
                try:
                    response = page.request.get("https://matcherino.com/__api/events/search?"+query, timeout=30000)
                    payload = response.json()
                    body = payload.get("body",{}) if isinstance(payload,dict) else {}
                    contents = body.get("contents",[]) if isinstance(body,dict) else []
                    region_counts = {}
                    for item in contents:
                        rid = str(item.get("gameRegionId") or "null")
                        region_counts[rid] = region_counts.get(rid,0)+1
                    print("[SEARCH VARIANT] "+json.dumps({
                        "name":name,"status":response.status,
                        "itemCount":body.get("itemCount") if isinstance(body,dict) else None,
                        "pageCount":body.get("pageCount") if isinstance(body,dict) else None,
                        "count":len(contents),"regionCounts":region_counts,
                        "samples":[{k:item.get(k) for k in ("id","title","gameRegionId","startAt","status","country","region","totalGoldRewardPayout","totalBalance","bracketIds","heroImg","thumbnailImg","rules","description","meta")} for item in contents[:5]]
                    },ensure_ascii=False)[:20000])
                except Exception as error:
                    print("[SEARCH VARIANT ERROR] "+name+" "+str(error)[:400])
            # Região Matcherino -> macro-região BSCinfos. Não há CN no catálogo no momento.
            try:
                response = page.request.get("https://matcherino.com/__api/games/regions?gameId=122",timeout=12000)
                data=response.json()
                print("[REGION CATALOG] "+json.dumps(data,ensure_ascii=False)[:14000])
            except Exception as error:
                print("[REGION CATALOG ERROR] "+str(error)[:500])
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

            # Confere diretamente a paginação pública de torneios sem filtro de tier.
            variants = [
                {"orgId":"1180","game":"122","type":"tournament","page":"0","pageSize":"100","sort":"startAt,desc"},
                {"game":"122","type":"tournament","page":"0","pageSize":"100","sort":"startAt,desc"},
                {"orgId":"1180","type":"tournament","page":"0","pageSize":"100","sort":"startAt,desc"},
                {"orgId":"1180","game":"122","gameRegionId":"30","type":"tournament","page":"0","pageSize":"20","sort":"startAt,desc"},
                {"orgId":"1180","game":"122","regionId":"30","type":"tournament","page":"0","pageSize":"20","sort":"startAt,desc"},
                {"orgId":"1180","game":"122","status":"ready,in-progress","type":"tournament","page":"0","pageSize":"100","sort":"startAt,desc"},
            ]
            for params in variants:
                try:
                    query="&".join(k+"="+v.replace(",","%2C") for k,v in params.items())
                    response=page.request.get("https://matcherino.com/__api/events/search?"+query,timeout=30000)
                    payload=response.json()
                    body=payload.get("body",{}) if isinstance(payload,dict) else {}
                    items=body.get("contents",[]) if isinstance(body,dict) else []
                    samples=[{
                        "id":x.get("id"),"title":x.get("title"),
                        "region_id":x.get("gameRegionId"),"game_id":x.get("gameId"),
                        "status":x.get("status"),"tier":x.get("supercellTier") or x.get("tier"),
                        "start_at":x.get("startAt"),"bracket_ids":x.get("bracketIds")
                    } for x in items[:5] if isinstance(x,dict)]
                    print("[SEARCH VARIANT] "+json.dumps({
                        "params":params,"status":response.status,
                        "count":len(items),"item_count":body.get("itemCount"),
                        "page_count":body.get("pageCount"),"next":body.get("links",{}).get("next"),
                        "samples":samples
                    },ensure_ascii=False,separators=(",",":"))[:9000])
                except Exception as exc:
                    print("[SEARCH VARIANT ERROR] "+json.dumps({"params":params,"error":str(exc)[:300]}))
            try:
                response=page.request.get("https://matcherino.com/__api/games/regions",timeout=30000)
                payload=response.json()
                body=payload.get("body") if isinstance(payload,dict) else payload
                if isinstance(body,dict): body=body.get("regions") or body.get("contents") or []
                regions=[{k:x.get(k) for k in ("id","name","slug","code","gameId","publisherId") if k in x} for x in (body or []) if isinstance(x,dict)]
                print("[GAME REGIONS] "+json.dumps({"status":response.status,"count":len(regions),"regions":regions[:100]},ensure_ascii=False,separators=(",",":"))[:12000])
            except Exception as exc:
                print("[GAME REGIONS ERROR] "+str(exc)[:300])
        finally:browser.close()

if __name__=="__main__":main()
