"""NCR output contract. Same schema is used by every model so the comparison is fair."""
DEFECT_TYPES=["weld_porosity","weld_crack","weld_undercut","coating_blister","corrosion","rivet_fault","surface_damage","sealant_defect","conforming"]
SEVERITIES=["none","minor","major","critical"]
OWNERS=["BU-SOUD","BU-REV","BU-AERO","NONE"]
NCR_SCHEMA={
 "type":"object","additionalProperties":False,
 "required":["defect_type","severity","severity_basis","owner","copy_to","procedure","cited_rule","measure_read","confidence","needs_human_decision","uncertainty_note"],
 "properties":{
  "defect_type":{"type":"string","enum":DEFECT_TYPES},
  "severity":{"type":"string","enum":SEVERITIES},
  "severity_basis":{"type":"string","enum":["sheet_measure","photo_only","both","undeterminable"]},
  "owner":{"type":"string","enum":OWNERS},
  "copy_to":{"type":"array","items":{"type":"string","enum":["BE-STRUCT"]}},
  "procedure":{"type":"string","enum":["PROC-W-014","PROC-C-021","PROC-A-007","NONE"]},
  "cited_rule":{"type":"string","description":"Section id and rule applied, e.g. PROC-W-014 4.3"},
  "measure_read":{"type":"string","description":"Measurement copied from the inspection sheet, or 'none'"},
  "confidence":{"type":"number","minimum":0,"maximum":1},
  "needs_human_decision":{"type":"boolean"},
  "uncertainty_note":{"type":"string"}}}
SYSTEM_PROMPT=("You assist a quality engineer on a production line. You receive a photo of a possible defect, a scanned inspection sheet and extracts of the applicable procedures. "
 "Return ONLY the JSON NCR draft. Apply the procedure thresholds literally. If the sheet has no measurement and the photo cannot settle severity, use severity_basis=undeterminable and lower confidence. "
 "Never decide disposition; a human must decide for every non-conforming item. All data is synthetic.")
