const $=s=>document.querySelector(s), area=$("#workspace"),login=$("#login"),form=$("#login form");
let token=sessionStorage.getItem("operator-session"),state,tab="Stations",busy=false,timer;
const escape=value=>String(value??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const money=cents=>(cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
const notice=message=>{clearTimeout(timer);$("#notice").textContent=message;timer=setTimeout(()=>$("#notice").textContent="",4500)};
function exit(){sessionStorage.removeItem("operator-session");token=null;state=null;area.replaceChildren();area.hidden=true;login.hidden=false;tab="Stations"}
async function request(data,url="/work"){
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(data)});
 if(r.status===401)exit();
 if(!r.ok)throw Error(r.status===401?"Check your key or sign in again.":r.status===429?"Wait one minute before trying again.":"Change declined. Check the current status and refresh.");
 return r.json();
}
async function update(data={}){
 if(busy)return;
 busy=true;area.inert=true;
 try{
 const result=await request({action:"view",business:state?.tenant.id,revision:state?.tenant.revision,...data});
 if(result.signedOut)return exit();
 state=result;draw();if(data.action&&data.action!=="view")notice("Saved in the simulation.");
 }catch(e){notice(e.message)}finally{busy=false;area.inert=false}
}
form.onsubmit=async e=>{e.preventDefault();try{
 const {key}=Object.fromEntries(new FormData(form));form.reset();
 token=(await request({key:key.trim()},"/login")).token;
 sessionStorage.setItem("operator-session",token);await update()
}catch(e){notice(e.message)}};
const btn=(name,act,extra="",style="ghost")=>`<button type="button" class="${style}" data-action="${act}" ${extra}>${name}</button>`;
const field=(label,key,value="",attrs='maxlength="70"')=>`<label>${label}<input required name="${key}" value="${escape(value)}" ${attrs}></label>`;
const select=(label,key,entries,current)=>`<label>${label}<select name="${key}">${entries.map(([k,v])=>`<option value="${escape(k)}" ${k===current?"selected":""}>${escape(v)}</option>`).join("")}</select></label>`;
const plan=value=>select("Equipment plan","plan",[["standard","Standard · 10%"],["starter","Starter · 30%"]],value);
const start=(action,id="")=>`<form data-op="${action}" data-id="${id}">`;
const end=label=>`<button>${label}</button></form>`;
function station(s){
 const active=state.rentals.filter(r=>r.station===s.id&&r.status==="active");
 const free=[],can=state.user.role!=="viewer",admin=state.user.role==="admin";
 const bays=Array.from({length:8},(_,i)=>{
 const out=active.find(a=>a.bay===i+1);if(!out)free.push([i+1,"Dock "+(i+1)]);
 return `<div class="bay ${out||!s.online?"out":""}">${i+1} · ${out?"Out":s.online?"Ready":"Offline"}</div>`;
 }).join("");
 return `<article class="panel"><small>NR-${s.id} · ${s.online?"Online":"Offline"}</small><h2>${escape(s.venue)}</h2>
 <p>${s.plan==="standard"?"Standard · 10%":"Starter · 30%"} · ${money(s.rate)} / 30 min</p>
 <b>${free.length} of 8 available</b>${free.length<3?'<p class="warning">Low inventory</p>':""}
 <div class="bays">${bays}</div>
 ${can&&s.online&&free.length?start("pickup",s.id)+'<div class="pair">'+select("Battery","bay",free)+select("Reader outcome","mode",[["start","Approved"],["decline","Declined"],["jam","Dock jam"]])+'</div>'+end("Simulate rental →"):""}
 ${can?`<details><summary>Station settings</summary>${start("rate",s.id)+field("Location","venue",s.venue)+field("USD per 30 minutes","rate",(s.rate/100).toFixed(2),'type="number" min=".25" max="30" step=".01"')+end("Save for future rentals")}
 ${admin?start("plan",s.id)+plan(s.plan)+end("Change simulated plan"):""}<p></p>${btn(s.online?"Take offline":"Reconnect","power",'data-station="'+s.id+'"')}</details>`:""}
 ${active.map(r=>`<div class="line"><b>Dock ${r.bay} · ${money(r.rate)} / 30 min</b>${can&&s.online?start("finish",s.id)+'<input type="hidden" name="rental" value="'+r.rental+'"><div class="pair">'+field("Elapsed minutes","minutes",60,'type="number" min="1" max="10080"')+select("Return outcome","mode",[["return","Returned"],["failure","Charge failed"]])+'</div>'+end("Return battery"):s.online?"In use":"Reconnect to return"}</div>`).join("")}</article>`;
}
const label={active:"In use",paid:"Settled",review_failed:"Payment failed · Review",closed:"Dock jam · Hold released",review_late:"Late return · Review",refunded:"Refunded"};
function draw(){
 const {user,tenant,businesses,users,totals,stations,rentals,ledger,audit,newKey}=state;
 const admin=user.role==="admin",tabs=["Stations","Rentals","Statements","History",...(admin?["Access"]:[])];
 const business=admin?select("Business","company",businesses.map(b=>[b.id,b.name]),tenant.id):"";
 const metrics=[["Estimated balance",totals.net],["Rentals less refunds",totals.gross],["Commission",totals.commission],["Reader costs",totals.processing]];
 let content="";
 if(tab==="Stations"){
 content=`<p>Test a pickup, then set the elapsed time and return the battery. Sample terms bill each started half hour, capped at $30. Returns at 24 hours or later go to review.</p><div class="grid">${stations.map(station).join("")}${admin?'<article class="panel"><h2>Add a virtual station</h2>'+start("station")+field("Location","venue")+plan("standard")+end("Add NevaRed 8")+'</article>':""}</div>`;
 if(!stations.length&&!admin)content+="<p>Ask the administrator to assign a station to this business.</p>";
 }else if(tab==="Rentals"){
 content=`<section class="panel"><h2>Rental activity</h2><p>Active rentals and recent outcomes. Times use your device’s time zone.</p>${rentals.map(r=>`<div class="line"><div><b>${escape(r.venue)} · Dock ${r.bay}</b><br><span>${new Date(r.started).toLocaleString()} · ${r.rental.slice(0,8)}</span><br>${label[r.status]}${r.minutes?" · "+r.minutes+" min":""}</div><strong>${["paid","refunded"].includes(r.status)?money(r.amount):"—"}</strong>${r.status==="paid"&&user.role!=="viewer"?btn("Refund","refund",`data-station="${r.station}" data-rental="${r.rental}"`):""}</div>`).join("")||"No rentals yet. Start one under Stations."}</section>`;
 }else if(tab==="Statements"){
 content=`<section class="panel"><h2>Settlement estimates</h2><p>Simulated rentals only. Each charge deducts 2.7% plus $0.05 and the plan commission. A simulated refund reverses the gross amount and commission, leaving the reader fee. No payouts are sent.</p>${ledger.map(l=>`<div class="line"><b>${l.rental.slice(0,8)} · ${l.kind}</b><span>Gross ${money(l.gross)} · Commission ${money(l.commission)} · Reader ${money(l.processing)}</span><b>Net ${money(l.net)}</b></div>`).join("")||"No entries yet."}<p></p>${ledger.length?btn("Download recent entries (CSV)","export"):""}</section>`;
 }else if(tab==="History"){
 content=`<section class="panel"><h2>Recent changes</h2>${audit.map(a=>`<div class="line"><b>${escape(a.name)} · ${escape(a.action)}</b><span>${escape(a.subject).slice(0,9)} · ${new Date(a.at).toLocaleString()}</span></div>`).join("")||"No changes recorded."}</section>`;
 }else if(admin){
 content=`<div class="grid"><section class="panel"><h2>Workspace access</h2>${users.map(u=>`<div class="line"><b>${escape(u.name)} · ${u.role}</b>${btn("Revoke","revoke",'data-uid="'+u.id+'"')}</div>`).join("")}<p></p>${start("invite")+field("Practice user name","name")+select("Role","role",[["viewer","Read only"],["operator","Manage rentals"]])+end("Create access key")}</section>
 <section class="panel"><h2>Separate business</h2><p>Practice businesses have independent stations, staff, reports and balances. Use fictional data only.</p>${start("create")+field("Business name","name")+end("Create with operator key")}</section></div>`
 }
 login.hidden=true;area.hidden=false;
 area.innerHTML=`<div class="heading"><div><small>${escape(user.name)} · ${user.role}</small><h1>${escape(tenant.name)}</h1><p>Virtual NevaRed 8 fleet · No real payments</p></div>${business}<div>${btn("Refresh","view")} ${btn("Sign out","logout")}</div></div>
 ${newKey?`<div class="panel">Save this practice key now. It will disappear on the next action.<strong> ${newKey}</strong></div>`:""}
 <div class="metrics">${metrics.map(([l,v])=>`<div class="panel"><span>${l}</span><b>${money(v)}</b></div>`).join("")}</div>
 <nav>${tabs.map(t=>`<button data-tab="${t}" aria-pressed="${tab===t}">${t}</button>`).join("")}</nav>${content}`;delete state.newKey;
}
area.onchange=e=>{if(e.target.name==="company")update({business:Number(e.target.value)})};
area.onclick=e=>{
 const {action,tab:next,uid,station,rental}=e.target.dataset;
 if(next){tab=next;draw();return}
 if(!action)return;
 if(action==="export"){
 const rows=state.ledger.map(l=>[l.id,l.rental,l.kind,l.gross,l.commission,l.processing,l.net,new Date(l.posted).toISOString()]);
 const a=document.createElement('a');a.download="nevared-simulation.csv";
 a.href=URL.createObjectURL(new Blob(["entry,rental,type,gross_cents,commission_cents,reader_cents,net_cents,posted_utc\n"+rows.map(r=>r.join(",")).join("\n")],{type:"text/csv"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;
 }
 if(["refund","revoke"].includes(action)&&!confirm("Confirm this change in the simulation?"))return;
 update({action,uid:Number(uid),station:Number(station),rental});
};
area.onsubmit=e=>{
 e.preventDefault();const f=e.target,values=Object.fromEntries(new FormData(f));
 for(const k of ["minutes","bay"])if(k in values)values[k]=Number(values[k]);
 if("rate" in values)values.rate=Math.round(Number(values.rate)*100);
 update({...values,station:Number(f.dataset.id),action:values.mode||f.dataset.op});
};
if(token)update();
