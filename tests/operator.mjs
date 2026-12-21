import test from "node:test";
import assert from "node:assert/strict";
import {workspace} from "../operator/workspace.mjs";
import {restore,snapshot} from "../tools/recovery.mjs";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
function open(path){
 const w=workspace(path),k=w.setup(),token=w.login(k.operator);
 const read=(t=token)=>w.execute(t);
 const act=(action,args={},t=token)=>w.execute(t,{station:1,bay:1,action,revision:read(t).tenant.revision,...args});
 return {w,k,token,read,act};
}
test("Business isolation, revocation, operator vs viewer permissions and session expiry on sign-out",()=>{
 const {w,k,read,act}=open();
 assert.throws(()=>w.login("no"));
 const second=w.login(k.second),admin=w.login(k.admin),v=w.login(k.viewer);
 assert.throws(()=>act("start",{station:3}));
 assert.throws(()=>act("start",{business:2},second));
 assert.throws(()=>act("start",{},v));
 assert.throws(()=>act("invite",{name:"User",role:"viewer"}));
 assert.throws(()=>act("view",{business:2}));
 const nr=act("create",{name:"Private fleet"},admin);
 const key=nr.newKey;
 const operator=w.login(key);
 assert.equal(read(operator).stations.length,0);
 const st=act("station",{business:nr.tenant.id,revision:nr.tenant.revision,plan:"standard",venue:"Studio"},admin);
 const a=act("start",{station:st.stations[0].id},operator);
 assert.equal(a.rentals.length,1);
 assert.equal(read(second).rentals.length,0);
 assert.doesNotMatch(JSON.stringify(read()),/Private fleet|Studio/);
 const viewer=read(admin).users.find(u=>u.role==="viewer");
 act("revoke",{uid:viewer.id},admin);
 assert.throws(()=>read(v));assert.throws(()=>w.login(k.viewer));
 w.execute(operator,{action:"logout"});assert.throws(()=>read(operator));
 w.close();
});
test("One hour, both plans, protected original rate and commission, one posting per rental and reversal",()=>{
 for(const station of [1,2]){
 const {w,k,read,act}=open(),admin=w.login(k.admin);
 const initial=read().tenant.revision;
 const {rental}=act("start",{station}).rentals[0];
 assert.throws(()=>act("start",{station}));
 assert.throws(()=>act("start",{station,bay:2,revision:initial}));
 act("rate",{station,rate:400,venue:"Changed"});
 act("plan",{station,plan:station===1?"starter":"standard"},admin);
 const result=act("return",{station,rental,minutes:60});
 const commission=station===1?60:180;
 assert.deepEqual({...result.totals},{gross:600,commission,processing:21,net:579-commission});
 assert.equal(result.rentals[0].processor.capture.application_fee_amount,commission);
 assert.throws(()=>act("return",{station,rental,minutes:60}));
 assert.equal(act("refund",{station,rental}).totals.net,-21);
 assert.throws(()=>act("refund",{station,rental}));
 assert.equal(read().ledger.length,2);w.close();
 }
});
test("Declines, jammed docks, offline stations, late returns and capture failure post no money",()=>{
 const {w,act,read}=open();
 act("decline");act("jam");
 const {rental}=act("start").rentals[0];
 act("power");assert.throws(()=>act("return",{rental,minutes:5}));act("power");
 act("failure",{rental,minutes:15});
 const next=act("start").rentals[0];
 act("return",{rental:next.rental,minutes:1440});
 assert.equal(read().totals.net,0);assert.equal(read().ledger.length,0);
 for(const [minutes,gross] of [[1,300],[30,300],[31,600],[59,600],[61,900],[600,3000]]){
 const id=act("start").rentals[0].rental;
 assert.equal(act("return",{rental:id,minutes}).ledger[0].gross,gross)
 }
 w.close();
});
test("Encrypted recovery checks integrity and refuses to overwrite other databases",()=>{
 const folder=mkdtempSync(join(tmpdir(),"nevared-recovery-"));
 const db=join(folder,"simulation.db"),key=join(folder,"recovery.key"),dest=join(folder,"restored.db");
 try{
 const {w,act,k}=open(db);
 const {rental}=act("start").rentals[0];
 act("return",{rental,minutes:60});w.close();
 const archive=snapshot(db,folder,key);
 restore(archive,key,dest);
 assert.throws(()=>restore(archive,key,dest));
 const restored=workspace(dest);assert.equal(restored.execute(restored.login(k.operator)).totals.net,519);restored.close();
 const bytes=readFileSync(archive);bytes[45]^=2;writeFileSync(archive,bytes);
 assert.throws(()=>restore(archive,key,join(folder,"bad.db")));
 }finally{rmSync(folder,{force:true,recursive:true})}
});
