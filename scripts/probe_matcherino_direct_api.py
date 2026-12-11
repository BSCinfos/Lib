#!/usr/bin/env python3
import json
import requests

BASE="https://matcherino.com"
HEADERS={"User-Agent":"Mozilla/5.0 (compatible; BSCinfosPublicTournamentIndexer/1.0)","Accept":"application/json"}

def shape(v):
    if isinstance(v,dict):
        out={"type":"object","keys":sorted(v.keys())[:100]}
        for k,x in v.items():
            if isinstance(x,(dict,list)):
                out[k]=shape(x)
        return out
    if isinstance(v,list):
        out={"type":"array","count":len(v)}
        if v and isinstance(v[0],dict): out["first_item_keys"]=sorted(v[0].keys())[:100]
        return out
    return {"type":type(v).__name__}

def main():
    session=requests.Session()
    session.headers.update(HEADERS)
    tests=[
      ("/__api/brackets",{"bountyId":"228095","id":"32428","isAdmin":"false"}),
      ("/__api/brackets/standings",{"bountyId":"228095","enrich":"true"}),
      ("/__api/games/regions",{}),
      ("/__api/games/modes",{}),
      ("/__api/games/brawlstars/brawlers",{}),
      ("/__api/games/brawlstars/match/locations",{}),
    ]
    for path,params in tests:
        try:
            response=session.get(BASE+path,params=params,timeout=25)
            try: payload=response.json()
            except Exception: payload={"text":response.text[:300]}
            body=payload.get("body") if isinstance(payload,dict) and "body" in payload else payload
            extra={}
            if path.endswith("/games/regions") and isinstance(body,list):
                extra["regions"]=[{k:x.get(k) for k in ("id","name","gameId")} for x in body if isinstance(x,dict)]
            print("[DIRECT API] "+json.dumps({"path":path,"params":params,"status":response.status_code,"shape":shape(payload),**extra},ensure_ascii=False,separators=(",",":"))[:12000])
        except Exception as exc:
            print("[DIRECT API ERROR] "+path+" "+str(exc)[:250])

if __name__=="__main__":main()
