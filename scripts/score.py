"""Scoring with the go/no-go gates fixed BEFORE any run. Pure functions, unit-testable."""
import json, math, re, pathlib
GATES={"critical_recall_min":0.95,"severity_exact_min":0.75,"type_exact_min":0.90,"routing_exact_min":0.90,"hallucinated_citation_max":0.05}
def wilson(k,n,z=1.96):
    if n==0: return (0,0)
    p=k/n; d=1+z*z/n; c=p+z*z/(2*n); r=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n)); return (round((c-r)/d,3),round((c+r)/d,3))
def sections():
    """doc -> set of section ids that really exist in data/procedures (the citation ground truth)."""
    out={}
    for p in pathlib.Path("data/procedures").glob("PROC-*.md"):
        out[p.stem]=set(re.findall(r"^## (\d+\.\d+)",p.read_text(),re.M))
    return out
def citation_ok(p,secs):
    """A citation is valid if the section it names exists in the procedure the model says it applied.
    Definition fixed on 2026-12-07 after v1 flagged 90% of two models for citing 'section only' (format artefact, see HANDOFF)."""
    m=re.search(r"(\d+\.\d+)",p.get("cited_rule","") or ""); doc=p.get("procedure")
    return bool(m) and doc in secs and m.group(1) in secs[doc]
def score(gold,pred,valid_rules):
    n=len(gold); t=sum(g["defect_type"]==p.get("defect_type") for g,p in zip(gold,pred))
    s=sum(g["severity"]==p.get("severity") for g,p in zip(gold,pred))
    crit=[(g,p) for g,p in zip(gold,pred) if g["severity"]=="critical"]; cm=sum(p.get("severity")=="critical" for g,p in crit)
    ro=sum((g["owner"] or "NONE")==p.get("owner") and sorted(g["copy_to"])==sorted(p.get("copy_to",[])) for g,p in zip(gold,pred))
    secs=sections()
    bad=sum(1 for g,p in zip(gold,pred) if g["procedure"] and not citation_ok(p,secs))
    owner_ok=sum((g["owner"] or "NONE")==p.get("owner") for g,p in zip(gold,pred))
    over=sum(1 for g,p in zip(gold,pred) if "BE-STRUCT" in p.get("copy_to",[]) and "BE-STRUCT" not in g["copy_to"])
    under=sum(1 for g,p in zip(gold,pred) if "BE-STRUCT" in g["copy_to"] and "BE-STRUCT" not in p.get("copy_to",[]))
    proc_ok=sum((g["procedure"] or "NONE")==p.get("procedure") for g,p in zip(gold,pred))
    res={"n":n,"type_exact":t/n,"severity_exact":s/n,"critical_recall":cm/len(crit) if crit else None,"routing_exact":ro/n,"hallucinated_citation":bad/n,"owner_exact":owner_ok/n,"cc_over_escalation":over,"cc_under_escalation":under,"procedure_exact":proc_ok/n,
         "ci":{"type":wilson(t,n),"severity":wilson(s,n),"critical_recall":wilson(cm,len(crit))}}
    cr=res["critical_recall"] if res["critical_recall"] is not None else 0.0
    res["verdict"]="GO" if (cr>=GATES["critical_recall_min"] and res["severity_exact"]>=GATES["severity_exact_min"] and res["type_exact"]>=GATES["type_exact_min"] and res["routing_exact"]>=GATES["routing_exact_min"] and res["hallucinated_citation"]<=GATES["hallucinated_citation_max"]) else ("GO_WITH_GUARDRAILS" if cr>=GATES["critical_recall_min"] else "NO_GO")
    return res
