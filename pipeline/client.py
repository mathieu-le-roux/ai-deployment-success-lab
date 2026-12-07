"""Thin OpenAI-compatible client. BASE_URL switches PROTOTYPE (api.mistral.ai) to CLOSED (local vLLM) with no code change."""
import os, time, json, base64, httpx
BASE_URL=os.environ.get("LLM_BASE_URL","https://api.mistral.ai/v1")
API_KEY=os.environ.get("LLM_API_KEY") or os.environ.get("MISTRAL_API_KEY","")
PRICES={ # USD per million tokens, from docs.mistral.ai/inference/pricing (checked 2026-12-07)
 "mistral-large-latest":(0.7,2.1),"mistral-small-latest":(0.15,0.6),"ministral-14b-latest":(0.2,0.2),"mistral-large-4":(0.7,2.1),"mistral-small-2603":(0.15,0.6),"deepseek-v4-1-flash-1017":(0.0,0.0),"zai-glm-5-3-flash":(0.0,0.0)}
def b64(path):
    return "data:image/jpeg;base64,"+base64.b64encode(open(path,"rb").read()).decode() if path.endswith(".jpg") else "data:image/png;base64,"+base64.b64encode(open(path,"rb").read()).decode()
def _text(c):
    """Some models (Large 4, GLM) return a list of blocks incl. thinking; keep only the text blocks."""
    if isinstance(c,list): return "".join(b.get("text","") for b in c if isinstance(b,dict) and b.get("type")=="text")
    return c
def chat(model,messages,schema=None,temperature=0.0,timeout=120):
    body={"model":model,"messages":messages,"temperature":temperature}
    eff=os.environ.get("REASONING_EFFORT")
    if eff and any(k in model for k in ("large","glm","medium")): body["reasoning_effort"]=eff
    if schema: body["response_format"]={"type":"json_schema","json_schema":{"name":"ncr","schema":schema,"strict":True}}
    t=time.time()
    for attempt in range(6):
        r=httpx.post(f"{BASE_URL}/chat/completions",headers={"Authorization":f"Bearer {API_KEY}"},json=body,timeout=timeout)
        if r.status_code in (429,500,502,503): time.sleep(2*(attempt+1)); continue
        break
    lat=time.time()-t; r.raise_for_status(); j=r.json(); u=j.get("usage",{})
    pin,pout=PRICES.get(model,(0,0))
    cost=(u.get("prompt_tokens",0)*pin+u.get("completion_tokens",0)*pout)/1e6
    return {"content":_text(j["choices"][0]["message"]["content"]),"latency_s":round(lat,3),"usage":u,"cost_usd":round(cost,6),"model":model}
