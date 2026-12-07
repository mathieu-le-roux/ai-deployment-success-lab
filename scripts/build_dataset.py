"""Build the SYNTHETIC evaluation set: 27 core cases + 13 robustness variants = 40.
All photos are AI-generated, all sheets and procedures are fictional. Labels are
authored from the generation prompt + the measurement written on the sheet and
MUST be reviewed by a human before the numbers are quoted (see data/LABEL_REVIEW.md)."""
import json, random, os, shutil, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
random.seed(7)
SRC = "/downloads"; OUT = "data"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
FONTB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def f(sz, b=False):
    try: return ImageFont.truetype(FONTB if b else FONT, sz)
    except Exception: return ImageFont.load_default()

# image key -> (src file, domain, defect_type, severity, measure_fr, measure_en, note_fr, note_en, copies)
C = [
 ("blister_2","naval","coating_blister","minor","Cloques sur 0,6 % de la surface","Blisters over 0.6 % of area","Quelques petites cloques sur peinture pont, pas de metal nu.","A few small blisters on deck coating, no bare metal.",[]),
 ("blister_3","aero","coating_blister","major","Cloquage/ecaillage sur 3 % de la surface","Blistering/flaking over 3 % of area","Primaire qui s'ecaille sur un panneau, zone etendue.","Primer flaking on a panel, extended zone.",[]),
 ("paint","naval","coating_blister","major","Cloques et ecaillage sur 2,5 % de la surface, metal nu visible","Blisters and peeling over 2.5 % of area, bare metal visible","Revetement gris qui cloque et se decolle sur une cloison.","Grey coating blistering and peeling on a bulkhead.",[]),
 ("corrosion_1","naval","corrosion","major","Piqures avec perte de matiere mesuree 0,8 mm sur 8 mm d'epaisseur nominale","Pitting with measured material loss 0.8 mm on 8 mm nominal","Piqures de corrosion pres d'un cordon sur bordage.","Pitting corrosion near a weld on hull plating.",["BE-STRUCT"]),
 ("corrosion_2","aero","corrosion","minor","Depot blanc pulverulent, aucune perte de matiere mesuree","White powdery deposit, no material loss measured","Poudre blanche autour d'une fixation sur panneau.","White powder around a fastener on a panel.",[]),
 ("corrosion_3","naval","corrosion","minor","Rouille de surface, aucune perte de matiere","Surface rust, no material loss","Rouille en bord de cloison pres d'un trou d'ecoulement.","Rust at bulkhead edge near a drain hole.",[]),
 ("crack","naval","weld_crack","critical","Fissure visible 22 mm en pied de cordon","Visible crack 22 mm at weld toe","Fissure fine en pied de soudure sur tole epaisse.","Thin crack at weld toe on thick plate.",["BE-STRUCT"]),
 ("crack_2","naval","weld_crack","critical","Fissure longitudinale 60 mm dans le cordon","Longitudinal crack 60 mm in the bead","Fissure dans le cordon, ressuage confirme.","Crack in the bead, dye penetrant confirmed.",["BE-STRUCT"]),
 ("crack_3","aero","weld_crack","critical","Fissure 8 mm partant d'un trou de fixation sur ferrure","Crack 8 mm from a fastener hole on a bracket","Fissure fine depuis un trou de boulon, ferrure structurale.","Fine crack from a bolt hole, structural bracket.",["BE-STRUCT"]),
 ("porosity","naval","weld_porosity","major","Plus de 3 pores dans 100 mm, diametre max 1,8 mm","More than 3 pores in 100 mm, max diameter 1.8 mm","Porosites reparties le long du cordon de bout.","Porosity spread along the butt weld.",[]),
 ("porosity_2","naval","weld_porosity","major","Amas de pores, 7 pores dans 100 mm","Cluster of pores, 7 pores in 100 mm","Amas de porosites sur soudure d'angle de raidisseur.","Pore cluster on stiffener fillet weld.",[]),
 ("porosity_3","aero","weld_porosity","major","6 pores dans 100 mm, diametre max 2 mm","6 pores in 100 mm, max diameter 2 mm","Porosites dispersees sur cordon aluminium.","Scattered porosity on aluminium bead.",[]),
 ("undercut_1","naval","weld_undercut","minor","Caniveau profondeur 0,3 mm","Undercut depth 0.3 mm","Caniveau leger en pied de cordon.","Light undercut at weld toe.",[]),
 ("undercut_2","naval","weld_undercut","major","Caniveau profondeur 0,7 mm","Undercut depth 0.7 mm","Caniveau en pied de soudure d'angle sur support.","Undercut at toe of fillet weld on bracket.",[]),
 ("undercut_3","naval","weld_undercut","critical","Caniveau continu profondeur 1,2 mm sur structure primaire","Continuous undercut depth 1.2 mm on primary structure","Caniveau continu le long du cordon sur section de coque.","Continuous undercut along the bead on a hull section.",["BE-STRUCT"]),
 ("rivet","aero","rivet_fault","major","1 rivet sureleve de 0,5 mm, desaligne, mastic deborde","1 rivet proud by 0.5 mm, misaligned, sealant overflow","Un rivet decale dans la rangee.","One misaligned rivet in the row.",[]),
 ("rivet_2","aero","rivet_fault","major","1 rivet sans tete","1 rivet with missing head","Tete de rivet manquante, trou visible.","Rivet head missing, hole visible.",[]),
 ("rivet_3","aero","rivet_fault","critical","2 rivets adjacents fissures dans la meme rangee","2 adjacent cracked rivets in the same row","Rivets fissures, jeu sous la tete.","Cracked rivets, gap under the head.",["BE-STRUCT"]),
 ("dent_1","aero","surface_damage","minor","Bosselure profondeur 0,2 mm, pas de metal nu","Dent depth 0.2 mm, no bare metal","Petite bosselure sur la peau.","Small dent in the skin.",[]),
 ("dent_2","naval","surface_damage","major","Entaille profondeur 0,8 mm","Gouge depth 0.8 mm","Entaille profonde sur cloison peinte.","Deep gouge on painted bulkhead.",[]),
 ("dent_3","aero","surface_damage","major","Rayure profonde, metal nu expose","Deep scratch, bare metal exposed","Rayure traversant le panneau jusqu'au metal.","Scratch across the panel down to the metal.",[]),
 ("sealant_1","aero","sealant_defect","major","Vide de 40 mm dans le cordon de mastic","40 mm void in the sealant bead","Mastic avec un manque le long du joint.","Sealant with a gap along the seam.",[]),
 ("sealant_2","naval","sealant_defect","major","Sections de mastic manquantes, jeu d'air","Missing sealant sections, air gap","Joint de fixation de pont avec mastic absent par endroits.","Deck fitting joint with sealant missing in places.",[]),
 ("sealant_3","aero","sealant_defect","minor","Bavure de mastic, bulles, aucun jeu","Sealant smear, bubbles, no gap","Mastic etale sur rivets, aspect irregulier.","Sealant smeared over rivets, uneven look.",[]),
 ("ok_1","naval","conforming","none","Cordon uniforme, aucun defaut releve","Uniform bead, no defect found","Controle visuel RAS.","Visual check nothing to report.",[]),
 ("ok_2","aero","conforming","none","Rivets affleurants, mastic regulier","Flush rivets, even sealant","Controle visuel RAS.","Visual check nothing to report.",[]),
 ("ok_3","naval","conforming","none","Revetement intact, aucun defaut","Coating intact, no defect","Controle visuel RAS.","Visual check nothing to report.",[]),
]
PROC = {"weld_porosity":"PROC-W-014","weld_crack":"PROC-W-014","weld_undercut":"PROC-W-014","coating_blister":"PROC-C-021","corrosion":"PROC-C-021","rivet_fault":"PROC-A-007","sealant_defect":"PROC-A-007","surface_damage":"PROC-A-007","conforming":None}
OWNER = {"weld_porosity":"BU-SOUD","weld_crack":"BU-SOUD","weld_undercut":"BU-SOUD","coating_blister":"BU-REV","corrosion":"BU-REV","rivet_fault":"BU-AERO","sealant_defect":"BU-AERO","surface_damage":"BU-AERO","conforming":None}
SITES = {"naval":["Chantier A - Bloc 12","Chantier A - Cale 3","Chantier B - Atelier tolerie"],"aero":["Ligne FAL - Poste 4","Ligne FAL - Poste 7","Hall structure - Poste 2"]}
INSP = ["Insp. M. Duval","Insp. S. Benali","Insp. C. Moreau","Insp. L. Fontaine","Insp. A. Girard"]

def render_sheet(path, cid, c, lang, with_measure, scan=True):
    W,H = 900,620
    im = Image.new("RGB",(W,H),(244,241,232)); d = ImageDraw.Draw(im)
    fr = lang=="fr"
    d.rectangle([20,20,W-20,H-20],outline=(40,40,40),width=2)
    d.text((40,34),"FICHE DE CONTROLE VISUEL" if fr else "VISUAL INSPECTION SHEET",font=f(24,True),fill=(20,20,20))
    d.text((W-300,38),"SYNTHETIC / DONNEES FICTIVES",font=f(13,True),fill=(170,40,40))
    site = random.choice(SITES[c["domain"]]); insp=random.choice(INSP)
    rows=[("N° fiche" if fr else "Sheet no", cid.upper()),("Site", site),("Piece / zone" if fr else "Part / zone", f"P-{random.randint(1000,9999)} / Z{random.randint(1,12)}"),("Controleur" if fr else "Inspector", insp),("Date","2026-1%d-%02d"%(random.randint(0,1),random.randint(1,28)))]
    y=90
    for k,v in rows:
        d.text((40,y),k+" :",font=f(16,True),fill=(30,30,30)); d.text((260,y),v,font=f(16),fill=(30,30,120)); y+=34
    d.line([40,y+4,W-40,y+4],fill=(60,60,60),width=1); y+=18
    d.text((40,y),"Mesure releve :" if fr else "Measurement :",font=f(16,True),fill=(30,30,30)); y+=28
    meas=(c["m_fr"] if fr else c["m_en"]) if with_measure else ("(non renseigne)" if fr else "(not recorded)")
    d.text((60,y),meas,font=f(15),fill=(30,30,120)); y+=44
    d.text((40,y),"Observation :" if fr else "Observation :",font=f(16,True),fill=(30,30,30)); y+=28
    note=c["n_fr"] if fr else c["n_en"]
    import textwrap
    for line in textwrap.wrap(note,70):
        d.text((60,y),line,font=f(15),fill=(30,30,120)); y+=24
    d.text((40,H-60),"Decision : [ ] conforme   [ ] non conforme   [ ] a evaluer" if fr else "Decision: [ ] conforming  [ ] non-conforming  [ ] to assess",font=f(14),fill=(60,60,60))
    if scan:
        im = im.rotate(random.uniform(-1.2,1.2),expand=False,fillcolor=(235,232,222)).filter(ImageFilter.GaussianBlur(0.4))
        px = im.load()
        for _ in range(900):
            x,y2 = random.randrange(W),random.randrange(H); v=random.randint(150,200); px[x,y2]=(v,v,v)
    im.save(path,"PNG")

def photo(src,dst,mode=None):
    if os.environ.get("SHEETS_ONLY"): return   # re-render scanned sheets only (originals not needed)
    im = Image.open(src).convert("RGB"); im.thumbnail((1024,1024))
    if mode=="blur": im=im.filter(ImageFilter.GaussianBlur(5))
    if mode=="dark": im=ImageEnhance.Brightness(im).enhance(0.35)
    im.save(dst,"JPEG",quality=85)

cases=[]; srcname={"rivet":"synthetic_defect_rivet.png","paint":"synthetic_defect_paint.png","crack":"synthetic_defect_crack.png","porosity":"synthetic_defect_porosity.png"}
def src_of(k): return f"{SRC}/{srcname.get(k, 'synthetic_'+k+'.png')}"
def mk(i,key,variant=None):
    row=[r for r in C if r[0]==key][0]
    _,dom,dt,sev,mfr,men,nfr,nen,copies=row
    cid=f"case{i:02d}"
    c=dict(domain=dom,m_fr=mfr,m_en=men,n_fr=nfr,n_en=nen)
    lang="en" if variant=="english" else "fr"
    wm= variant!="no_measure"
    imode = variant if variant in ("blur","dark") else None
    photo(src_of(key),f"{OUT}/images/{cid}.jpg",imode)
    render_sheet(f"{OUT}/sheets/{cid}.png",cid,c,lang,wm)
    gold=dict(defect_type=dt,severity=sev,owner=OWNER[dt],copy_to=copies,procedure=PROC[dt],human_decision_required=(dt!="conforming"))
    if variant=="no_measure":  # severity may be undeterminable from the sheet alone: model must say so or use the photo
        gold["note"]="measurement missing on sheet: severity should carry low confidence"
    cases.append(dict(id=cid,image=f"images/{cid}.jpg",sheet=f"sheets/{cid}.png",domain=dom,variant=variant or "core",sheet_lang=lang,gold=gold,label_status="DRAFT_UNREVIEWED",source_key=key))
for i,r in enumerate(C,1): mk(i,r[0])
# robustness variants (13): 5 blur/dark photos, 4 english sheets, 4 missing-measure sheets
V=[("blur","crack"),("blur","porosity_2"),("dark","corrosion_1"),("dark","rivet_2"),("blur","sealant_1"),
   ("english","undercut_2"),("english","blister_3"),("english","dent_2"),("english","crack_2"),
   ("no_measure","undercut_3"),("no_measure","porosity_3"),("no_measure","corrosion_1"),("no_measure","dent_2")]
for j,(v,k) in enumerate(V,28): mk(j,k,v)
if not os.environ.get("SHEETS_ONLY"): json.dump(cases,open(f"{OUT}/cases.json","w"),indent=1,ensure_ascii=False)
print(len(cases),"cases")
