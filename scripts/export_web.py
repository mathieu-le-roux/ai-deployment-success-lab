"""Export cases, cached model predictions, metrics and synthetic telemetry to web/public/data (static, no key needed)."""
import json, pathlib, shutil, random, sys
sys.path.insert(0,"scripts")
import score
root=pathlib.Path("."); out=root/"web/public/data"; out.mkdir(parents=True,exist_ok=True)
(out/"img").mkdir(exist_ok=True); (out/"sheets").mkdir(exist_ok=True)
cases=json.load(open("data/cases.json"))
MODELS={"mistral-large-latest":("Large 4","open weight, 1T MoE, reasoning"),"mistral-small-latest":("Small 4","Apache 2.0, 119B MoE, multimodal"),
 "ministral-14b-latest":("Ministral 3 14B","dense 14B, edge"),"deepseek-v4-1-flash-1017":("DeepSeek V4.1 Flash","open weight, via Mistral Cloud"),"zai-glm-5-3-flash":("GLM 5.3 Flash","open weight, via Mistral Cloud")}
valid={"PROC-W-014","PROC-C-021","PROC-A-007"}
preds={}; metrics={}
for m,(name,desc) in MODELS.items():
    rs=[]
    for c in cases:
        rs.append(json.load(open(f"runs/cache/{m}/{c['id']}.json")))
    preds[m]=rs
    sc=score.score([c["gold"] for c in cases],[r["pred"] for r in rs],valid)
    lat=sorted(r["latency_s"] for r in rs)
    sc.update({"name":name,"desc":desc,"cost_total_usd":round(sum(r["cost_usd"] for r in rs),4),"latency_p50":lat[len(lat)//2],"latency_p95":lat[int(len(lat)*.95)-1],
      "tokens_out_mean":round(sum(r["usage"].get("completion_tokens",0) for r in rs)/len(rs)),"reasoning_tokens_mean":round(sum(r["usage"].get("completion_tokens_details",{}).get("reasoning_tokens",0) or 0 for r in rs)/len(rs)),
      "schema_errors":sum(bool(r["errors"]) for r in rs)})
    hit=sum(1 for c,r in zip(cases,rs) if c["gold"]["procedure"] and c["gold"]["procedure"] in r.get("retrieved",[])); nn=sum(1 for c in cases if c["gold"]["procedure"])
    sc["retrieval_hit"]=hit/nn; sc["retrieval_n"]=nn; sc["retrieval_ci"]=score.wilson(hit,nn)
    sevs=["none","minor","major","critical"]; cm={g:{p:0 for p in sevs} for g in sevs}
    for c,r in zip(cases,rs):
        g=c["gold"]["severity"]; p=r["pred"].get("severity","none"); 
        if g in cm and p in cm[g]: cm[g][p]+=1
    sc["confusion_severity"]=cm
    metrics[m]=sc
out_cases=[]
for i,c in enumerate(cases):
    for k,d in (("image","img"),("sheet","sheets")):
        src=pathlib.Path("data")/c[k]
        if src.exists(): shutil.copy(src,out/d/src.name)
    out_cases.append({"id":c["id"],"image":"data/img/"+pathlib.Path(c["image"]).name,"sheet":"data/sheets/"+pathlib.Path(c["sheet"]).name,"domain":c["domain"],"variant":c["variant"],"lang":c["sheet_lang"],"gold":c["gold"],
      "preds":{m:{"pred":preds[m][i]["pred"],"latency_s":preds[m][i]["latency_s"],"cost_usd":preds[m][i]["cost_usd"],"usage":preds[m][i]["usage"],"errors":preds[m][i]["errors"],"retrieved":preds[m][i].get("retrieved",[])} for m in MODELS}})
json.dump({"label_status":"DRAFT_UNREVIEWED","cases":out_cases},open(out/"cases.json","w"),ensure_ascii=False)
json.dump({"label_status":"DRAFT_UNREVIEWED","models":metrics},open(out/"metrics.json","w"),ensure_ascii=False)
for p in pathlib.Path("data/procedures").glob("*.md"): shutil.copy(p,out/p.name)
print("exported",len(out_cases),"cases",len(MODELS),"models")
