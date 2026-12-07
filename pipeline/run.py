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
def predict(case,model,index,vision=True,k=3,retries=1):
    sheet=b64(f"data/{case['sheet']}"); img=b64(f"data/{case['image']}")
    q=f"{case['domain']} inspection sheet defect severity rule"
    # retrieval query = first pass cheap embedding of the task text; sheet text is not OCR'd here, the model reads it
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
            return {"pred":obj,"errors":errs,"retrieved":[c["doc"] for c in ctx],**{x:r[x] for x in ("latency_s","usage","cost_usd","model")}}
        except Exception as e:
            last=str(e); time.sleep(1.5)
    return {"pred":{},"errors":[f"call_failed: {last}"],"latency_s":None,"usage":{},"cost_usd":0,"model":model,"retrieved":[]}
