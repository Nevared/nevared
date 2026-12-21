"""Regenerate public PDFs with ReportLab and the storefront catalog, from the repository root."""
import json, re, subprocess
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader, simpleSplit
from PIL import Image
from reportlab.pdfbase.pdfmetrics import stringWidth

config=json.loads(Path("pricing.json").read_text())
details,contact=json.loads(subprocess.check_output(["node","--input-type=module","-e",
    'import {details,contact} from "./store/catalog.js"; console.log(JSON.stringify([details,contact]))']))
out=Path("store/downloads")
out.mkdir(exist_ok=True)
ink="#0a1713"
muted="#42584f"
green="#39f592"
forest="#00663d"
def rect(x,y,w,h,fill):
    c.setFillColor(HexColor(fill))
    c.rect(x,y,w,h,fill=1,stroke=0)
def write(x,y,text,size=11,color=ink,bold=False,width=520,spacing=None):
    font="Helvetica-Bold" if bold else "Helvetica"
    c.setFont(font,size)
    c.setFillColor(HexColor(color))
    for line in simpleSplit(text,font,size,width):
        assert stringWidth(line,font,size)<=width+.01,line
        c.drawString(x,y,line)
        y-=spacing or size*1.38
    return y
def logo():
    c.saveState()
    c.translate(40,759)
    c.scale(.041,-.041)
    c.setFillColor(HexColor(green))
    path=c.beginPath()
    data=Path("store/studio/bolt.svg").read_text().split(' d="')[1].split('"')[0]
    for cmd,x,y in re.findall(r'([MLZ])(?:(\d+) (\d+))?',data):
        if cmd=="Z":path.close()
        elif cmd=="M":path.moveTo(int(x),int(y))
        else:path.lineTo(int(x),int(y))
    c.drawPath(path,fill=1,stroke=0)
    c.restoreState()
    write(69,742,"NevaRed",17,"#ffffff",True)
def start(file,title,tagline,eyebrow,model):
    global c
    c=Canvas(str(out/(file+".pdf")),pagesize=(612,792),invariant=1,pageCompression=1)
    c.setTitle(title+" | NevaRed")
    c.setAuthor("NevaRed")
    rect(0,531,612,261,ink)
    logo()
    write(41,693,eyebrow,10,green,True)
    y=write(40,648,title,32,"#ffffff",True,303,36)
    write(41,y-7,tagline,12,"#cdede0",False,286)
    if model<32:
        im=Image.open(f"store/studio/{model}-main-480.webp")
        c.drawImage(ImageReader(im),339,541,240,240,mask="auto")
    else:
        write(382,626,str(model),88,green,True,180)
        write(391,593,"DOCKING BAYS",12,"#ffffff",True,180)
def finish(path):
    rect(40,65,532,1,"#bfd1c9")
    write(40,40,"nevared.com",12,forest,True)
    write(212,40,contact["email"]+"     /     "+contact["phone"],11,ink)
    c.linkURL("https://nevared.com/"+path,(40,34,132,56))
    c.linkURL("mailto:"+contact["email"],(210,34,335,56))
    c.showPage()
    c.save()
for station in config["stations"]:
    if station.get("listed") is False: continue
    n=station["slots"]
    kind,desc,size,power,*pack=details[str(n)]
    start("nevared-"+str(n),"NevaRed "+str(n),kind+"   /   "+str(n)+" docking bays","PRODUCT SPECIFICATIONS     /     REFERENCE KIT",n)
    y=write(40,492,"Equipment and site requirements",20,ink,True)-10
    plan=config["plans"]
    commission=(f'Starter {plan["starter"]["commission"]}% or Standard {plan["standard"]["commission"]}%' if n==8 else str(config["softwarePercent"])+"%")
    rows=[
     ("Display",'43" portrait, 1080 × 1920' if n>=32 else '10.1" touchscreen, 1280 × 800'),
     ("Size and weight",size),
     ("Power",power + ". US adapter included."),
     ("Connectivity","4G or Wi-Fi, subject to local coverage and compatibility."),
     ("Batteries",f"{n} power banks included, one per docking bay."),
     ("Reader","Included with activated software. Merchant approval is separate."),
     ("Commission",commission+" of gross rental revenue. Processing is separate."),
     ("Setup","Confirm clearance, power supply and access for returns." if n<32 else "Confirm floor loading, anchoring, power and accessible clearance with an installer.")
    ]
    for k,v in rows:
        rect(40,y+13,532,.6,"#ccdad3")
        write(40,y-6,k,11,forest,True,125)
        y=write(180,y-6,v,11,ink,False,389)-9
    assert y>=159,(n,y)
    rect(40,87,532,85,"#eef7f2")
    write(55,150,"Before payment",12,forest,True)
    write(55,132,"Allow up to 2 months from payment to ship, plus transit. One-year limited hardware warranty from delivery for normal use and wear. Customer pays warranty shipping. Misuse, impacts, intentional damage, loss and theft excluded. See nevared.com/warranty/.",10.5,muted,False,495)
    finish("stations/"+str(n)+"/")
start("venue-guide","Charging for your guests","Explore a power bank rental station for your venue.","HOSTING GUIDE     /     NEVARED 8",8)
y=491
for i,(h,t) in enumerate([
 ("Let guests keep their phones","A guest reviews the rate, authorizes a rental and takes a portable power bank. They can stay mobile during a meal, workout or event. The proposed flow ends with a confirmed return to an eligible dock."),
 ("Make space for pickup and return","The eight-slot station has a reference footprint of 238 × 220 mm. Leave clearance for the screen and packs. Check outlet access, connectivity, accessibility and operating hours with the operator."),
 ("Decide who does what","Buy and run the station or negotiate a hosting arrangement with an independent operator. Agree on maintenance, support, access, loss, insurance and removal. Discuss any fixed rent or revenue share in writing."),
 ("Review before opening","Confirm hardware, processing approval and service availability. Check the displayed price, support contact and return instructions. Test a complete rental before inviting guests. No installation or revenue is guaranteed.")
]):
    write(40,y,str(i+1).zfill(2),14,forest,True)
    write(85,y,h,16,ink,True,480)
    y=write(85,y-20,t,11,muted,False,481)-34
assert y>75,y
write(40,89,"Interested in hosting? Send your venue name, city and preferred location.",12,forest,True)
finish("for-venues/")
