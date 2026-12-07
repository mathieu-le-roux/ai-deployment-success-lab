"""Scoring with the go/no-go gates fixed BEFORE any run. Pure functions, unit-testable."""
import json, math
GATES={"critical_recall_min":0.95,"severity_exact_min":0.75,"type_exact_min":0.90,"routing_exact_min":0.90,"hallucinated_citation_max":0.05}
def wilson(k,n,z=1.96):
    if n==0: return (0,0)
    p=k/n; d=1+z*z/n; c=p+z*z/(2*n); r=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n)); return (round((c-r)/d,3),round((c+r)/d,3))
def score(gold,pred,valid_rules):
    n=len(gold); t=sum(g["defect_type"]==p.get("defect_type") for g,p in zip(gold,pred))
    s=sum(g["severity"]==p.get("severity") for g,p in zip(gold,pred))
    crit=[(g,p) for g,p in zip(gold,pred) if g["severity"]=="critical"]; cm=sum(p.get("severity")=="critical" for g,p in crit)
    ro=sum((g["owner"] or "NONE")==p.get("owner") and sorted(g["copy_to"])==sorted(p.get("copy_to",[])) for g,p in zip(gold,pred))
    bad=sum(1 for g,p in zip(gold,pred) if g["procedure"] and p.get("cited_rule","").split(" ")[0] not in valid_rules)
    res={"n":n,"type_exact":t/n,"severity_exact":s/n,"critical_recall":cm/len(crit) if crit else None,"routing_exact":ro/n,"hallucinated_citation":bad/n,
         "ci":{"type":wilson(t,n),"severity":wilson(s,n),"critical_recall":wilson(cm,len(crit))}}
    cr=res["critical_recall"] if res["critical_recall"] is not None else 0.0
    res["verdict"]="GO" if (cr>=GATES["critical_recall_min"] and res["severity_exact"]>=GATES["severity_exact_min"] and res["type_exact"]>=GATES["type_exact_min"] and res["routing_exact"]>=GATES["routing_exact_min"] and res["hallucinated_citation"]<=GATES["hallucinated_citation_max"]) else ("GO_WITH_GUARDRAILS" if cr>=GATES["critical_recall_min"] else "NO_GO")
    return res
