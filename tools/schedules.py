"""Generate blank companion forms only. Run from project root with reportlab and pypdf."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor as color
from reportlab.pdfbase.pdfmetrics import stringWidth
from pypdf import PdfReader
import subprocess,json
version=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {policies} from "./store/catalog.js"; console.log(JSON.stringify(policies))']))
forms={
"venue": ("Venue placement schedule","Venue partnership agreement","venues",[
("Site and access",[
"Venue legal name and authorized contact | Operator legal name and authorized contact",
"Street address, city, state and postal code",
"Placement area, station IDs, ownership and condition",
"Operating and service access hours | Start date, term and renewal",
"Power, connectivity, permits, insurance and costs",
"Damage, accessibility, maintenance and outage contacts"]),
("Compensation and exit",[
"Rent or share, calculation base and adjustments for taxes, refunds, fees and disputes",
"Statements, payment dates and dispute process",
"Notice, cure period, removal deadline, site restoration and final settlement",
"Return arrangements for open rentals and additional terms or attachments"])]),
"service": ("Operator service order","Software service agreement","agreement",[
("Service and responsibilities",[
"Service provider legal name and address | Operator legal name and address",
"Station IDs, model, location and plan for each station",
"Enabled features, start date, term and renewal",
"Support contact, service hours and outage procedure",
"Merchant of record, processor, permissions and responsibility for guest refunds",
"Data access, retention, export and incident contacts"]),
("Fees and exit",[
"Commission on gross rentals, processing fees, tax and other charges",
"Settlement dates, statements, payout recipient and dispute deadlines",
"Treatment of refunds, chargebacks, upgrades and changes to rates",
"Notice, termination, outstanding rentals, final payments and attachments"])]),
"equipment": ("Equipment quote checklist","Preorder agreement","preorders",[
("Quote and equipment",[
"Seller legal name, address and contact | Buyer name and quote reference",
"Models, quantities, serial or configuration references and plan per station",
"Included packs, reader, cables, adapter and connectivity",
"Delivery address and approved shipping method",
"Equipment, freight, tax and total in USD | Quoted ship window and separate transit estimate",
"Operator service status, approval requirements and exclusions"]),
("Coverage and support",[
"Warrantor, contact, claim method and deadlines for each covered component",
"Coverage start, duration, exclusions and remedies by component",
"Parts, labor, freight responsibility and battery return instructions",
"Attached written warranties, return policy, terms version and open questions"])])
}
for key,(title,terms,route,sections) in forms.items():
    path=Path("store/downloads")/(key+"-schedule.pdf")
    c=Canvas(str(path),pagesize=(612,792),invariant=True)
    c.setAuthor("NevaRed")
    c.setTitle(title+" | NevaRed")
    ink="#0B211A"
    green="#00643E"
    def label(x,y,t,size=10,bold=False,col=ink):
        font="Helvetica-Bold" if bold else "Helvetica"
        assert x+stringWidth(t,font,size)<583,t
        c.setFillColor(color(col))
        c.setFont(font,size)
        c.drawString(x,y,t)
    c.setFillColor(color(ink));c.rect(0,685,612,107,fill=1,stroke=0)
    label(38,756,"NevaRed",16,True,"#46FF9B")
    label(38,713,title,25,True,"#FFFFFF")
    label(38,663,"Complete offline. Attach additional pages if needed. Keep a copy with the "+terms.lower()+".",10)
    label(38,647,"Do not include payment credentials, tracking keys or passwords. This form sends no information online.",10)
    y=617
    names=set()
    def row(txt):
        global y
        cols=txt.split(" | ")
        w=(536-(len(cols)-1)*12)/len(cols)
        for i,col in enumerate(cols):
            x=38+i*(w+12)
            assert stringWidth(col,"Helvetica-Bold",9)<w,col
            label(x,y,col,9,True)
            name=key+"_"+str(len(names)+1)
            names.add(name)
            c.acroForm.textfield(name=name,tooltip=col,x=x,y=y-23,width=w,height=19,fontSize=9,
                textColor=color(ink),fillColor=color("#F0F7F4"),borderColor=color("#A1BFB2"),
                borderWidth=.6,maxlen=int(w/6),fieldFlags="doNotScroll")
        y-=37
    for i,(heading,rows) in enumerate(sections):
        label(38,y,"0"+str(i+1)+"   "+heading,14,True,green);y-=19
        for txt in rows:row(txt)
        y-=6
    if key=="equipment":
        label(38,y,"Review only. This worksheet does not create an order, payment obligation or warranty.",10,True,green)
        y-=22
        row("Reviewed by and date | Follow-up contact and date")
    else:
        label(38,y,"By signing, both representatives incorporate the attached "+terms.lower()+" and listed attachments.",9,True,green)
        y-=22
        row(("Venue" if key=="venue" else "Provider")+" representative, title and date | Operator representative, title and date")
        label(38,y,"Signatures on printed copy",9,True)
        c.setStrokeColor(color(green));c.line(38,y-31,300,y-31);c.line(312,y-31,574,y-31)
    assert y>117
    label(38,55,"nevared.com/"+route+"/",10,True,green)
    label(310,55,"Terms reference   /   "+version,9,False,green)
    c.save()
    r=PdfReader(path)
    assert set(r.get_fields())==names
    a=[v.get_object() for v in r.pages[0]['/Annots']]
    assert len(a)==len(names) and {v['/T'] for v in a}==names and all(v['/AP']['/N'] and not v.get('/V') for v in a)
    print(path,len(a))
