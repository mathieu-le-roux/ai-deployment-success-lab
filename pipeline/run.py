"""One NCR prediction: sheet+photo+retrieved procedure extracts -> schema-validated JSON. Same code path for every model."""
import json, os, sys, time, hashlib, pathlib
sys.path.insert(0, os.path.dirname(__file__))
import httpx
from client import chat, b64, BASE_URL, API_KEY
from schema import NCR_SCHEMA, SYSTEM_PROMPT
from retrieval import chunks, top_k
EMBED_MODEL=os.environ.get("EMBED_MODEL","mistral-embed")
CACHE=pathlib.Path("runs/.embed_cache.json")
def embed(texts):
    r=httpx.post(f"{BASE_URL}/embeddings",headers={"Authorization":f"Bearer {API_KEY}"},json={"model":EMBED_MODEL,"input":texts},timeout=60)
    r.raise_for_status(); return [d["embedding"] for d in r.json()["data"]]
def build_index():
    cs=chunks(); vecs=embed([c["text"] for c in cs])
    for c,v in zip(cs,vecs): c["vec"]=v
    return cs
def validate(obj):
    """Minimal JSON-schema check (no external dependency): required keys + enums."""
    errs=[]
    for k in NCR_SCHEMA["required"]:
        if k not in obj: errs.append(f"missing {k}")
    for k,p in NCR_SCHEMA["properties"].items():
        if k in obj and "enum" in p and obj[k] not in p["enum"]: errs.append(f"bad enum {k}={obj[k]}")
    return errs
READ_MODEL=os.environ.get("READ_MODEL","mistral-small-latest")
READ_SCHEMA={"type":"object","additionalProperties":False,"required":["indication","measure","suspected_defect"],"properties":{"indication":{"type":"string"},"measure":{"type":"string"},"suspected_defect":{"type":"string","description":"one of: weld porosity, weld crack, weld undercut, coating blister, corrosion, rivet fault, surface damage, sealant defect, conforming"}}}
def read_sheet(case,img,sheet):
    f=pathlib.Path("runs/cache/read")/(case["id"]+".json"); f.parent.mkdir(parents=True,exist_ok=True)
    if f.exists(): return json.load(open(f))
    msgs=[{"role":"system","content":"Read the inspection sheet and the photo. Return the indication as written, the measurement as written (or 'none'), and the suspected defect family. No severity judgement."},
          {"role":"user","content":[{"type":"text","text":"Read this sheet and photo."},{"type":"image_url","image_url":sheet},{"type":"image_url","image_url":img}]}]
    r=chat(READ_MODEL,msgs,schema=READ_SCHEMA); o=json.loads(r["content"])
    out={"query":f"{o['suspected_defect']}: {o['indication']}. Measure: {o['measure']}. Severity thresholds and routing rule.","read":o,"latency_s":r["latency_s"],"cost_usd":r["cost_usd"]}
    json.dump(out,open(f,"w"),ensure_ascii=False); return out
def predict(case,model,index,vision=True,k=3,retries=1):
    sheet=b64(f"data/{case['sheet']}"); img=b64(f"data/{case['image']}")
    rd=read_sheet(case,img,sheet)   # stage A: cheap read of sheet+photo -> retrieval query (real RAG, content-based)
    q=rd["query"]
    qv=embed([q])[0]; ctx=top_k(qv,index,k)
    ctx_txt="\n\n".join(f"[{c['doc']}] {c['text']}" for c in ctx)+"\n\n[ROUTING] "+open("data/procedures/ROUTING.md").read()
    content=[{"type":"text","text":"Procedure extracts:\n"+ctx_txt+"\n\nInspection sheet (scan) and photo follow. Fill the NCR JSON."},
             {"type":"image_url","image_url":sheet}]
    if vision: content.append({"type":"image_url","image_url":img})
    msgs=[{"role":"system","content":SYSTEM_PROMPT},{"role":"user","content":content}]
    last=None
    for a in range(retries+1):
        try:
            r=chat(model,msgs,schema=NCR_SCHEMA)
            obj=json.loads(r["content"]); errs=validate(obj)
            return {"pred":obj,"errors":errs,"retrieval_query":q,"retrieved":[c["doc"] for c in ctx],**{x:r[x] for x in ("latency_s","usage","cost_usd","model")}}
        except Exception as e:
            last=str(e); time.sleep(1.5)
    return {"pred":{},"errors":[f"call_failed: {last}"],"latency_s":None,"usage":{},"cost_usd":0,"model":model,"retrieved":[]}
