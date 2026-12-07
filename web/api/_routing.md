# ROUTING table (SYNTHETIC, fictional organisation)
- weld_porosity, weld_crack, weld_undercut -> BU-SOUD (welding quality). Cracks also copy BE-STRUCT.
- coating_blister, corrosion -> BU-REV (coatings). Corrosion with material loss also copies BE-STRUCT.
- rivet_fault, surface_damage, sealant_defect -> BU-AERO (airframe quality). Critical rivet or crack-like cases also copy BE-STRUCT.
- conforming -> no owner, close the sheet.
Every non-conforming sheet requires a human decision before any rework order is created.
