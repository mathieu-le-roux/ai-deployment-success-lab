"""Procedure retrieval. Prototype: Mistral embeddings. Closed environment: any local embedding model behind the same function."""
import json, math, pathlib, re
PROC_DIR=pathlib.Path("data/procedures")
def chunks():
    out=[]
    for p in sorted(PROC_DIR.glob("*.md")):
        txt=p.read_text(); head=txt.splitlines()[0].lstrip("# ").split(" - ")[0]
        parts=re.split(r"\n(?=## )",txt)
        for part in parts[1:] or [txt]:
            out.append({"doc":p.stem,"title":head,"text":part.strip()})
    return out
def cosine(a,b):
    na=math.sqrt(sum(x*x for x in a)); nb=math.sqrt(sum(x*x for x in b)); return sum(x*y for x,y in zip(a,b))/((na*nb) or 1)
def top_k(query_vec,index,k=3):
    return sorted(index,key=lambda c:-cosine(query_vec,c["vec"]))[:k]
