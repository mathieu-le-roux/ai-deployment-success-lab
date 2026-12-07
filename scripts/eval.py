"""make eval: run all models on all cases, score against gates, write runs/<stamp>/{raw.jsonl,report.json}.
Usage: python scripts/eval.py --models mistral-large-latest mistral-small-latest --limit 40 [--dry]"""
import argparse, json, os, sys, time, pathlib, concurrent.futures as cf
sys.path.insert(0,"pipeline"); sys.path.insert(0,"scripts")
import score
ap=argparse.ArgumentParser(); ap.add_argument("--models",nargs="+",required=True); ap.add_argument("--limit",type=int,default=40)
ap.add_argument("--workers",type=int,default=16); ap.add_argument("--novision",action="store_true"); ap.add_argument('--budget',type=int,default=0); a=ap.parse_args()
import run
CACHE=pathlib.Path('runs/cache'); 
def cached(c,m,index,vision):
    f=CACHE/m/(c['id']+('' if vision else '_nv')+'.json'); f.parent.mkdir(parents=True,exist_ok=True)
    if f.exists(): return json.load(open(f))
    r=run.predict(c,m,index,vision=vision); json.dump(r,open(f,'w'),ensure_ascii=False); return r
cases=json.load(open("data/cases.json"))[:a.limit]
index=run.build_index()
valid={"PROC-W-014","PROC-C-021","PROC-A-007"}
stamp=time.strftime("%Y%m%d-%H%M%S"); out=pathlib.Path("runs")/stamp; out.mkdir(parents=True,exist_ok=True)
report={"stamp":stamp,"label_status":"DRAFT_UNREVIEWED unless data/LABEL_REVIEW.md says otherwise","models":{}}
with open(out/"raw.jsonl","w") as raw:
    for m in a.models:
        with cf.ThreadPoolExecutor(a.workers) as ex:
            res=list(ex.map(lambda c: cached(c,m,index,not a.novision),cases))
        for c,r in zip(cases,res): raw.write(json.dumps({"case":c["id"],"model":m,**r},ensure_ascii=False)+"\n")
        sc=score.score([c["gold"] for c in cases],[r["pred"] for r in res],valid)
        lat=sorted(r["latency_s"] for r in res if r["latency_s"])
        sc.update({"schema_errors":sum(bool(r["errors"]) for r in res),"cost_total_usd":round(sum(r["cost_usd"] for r in res),4),
                   "latency_p50":lat[len(lat)//2] if lat else None,"latency_p95":lat[int(len(lat)*.95)-1] if lat else None})
        report["models"][m]=sc; print(m,json.dumps({k:sc[k] for k in("severity_exact","critical_recall","type_exact","routing_exact","verdict","cost_total_usd")}))
json.dump(report,open(out/"report.json","w"),indent=1); print("wrote",out)
