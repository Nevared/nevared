import {DatabaseSync} from "node:sqlite";
import {randomBytes,createHash,randomUUID} from "node:crypto";
import {pickup,finish,entry,terminalPlan} from "./ledger.mjs";
import prices from "../pricing.json" with {type:"json"};
const secret=()=>randomBytes(32).toString("hex"), digest=k=>createHash("sha256").update(k).digest("hex");
function check(value){if(!value)throw Error("Check access, station and current status. Refresh to retry.")}
function text(value){check(typeof value==="string"&&value.trim()&&value.length<=70);return value.trim()}
export function workspace(path=":memory:"){
 const db=new DatabaseSync(path);
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS businesses(id INTEGER PRIMARY KEY,name TEXT NOT NULL,revision INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,business INTEGER REFERENCES businesses,name TEXT,role TEXT,token TEXT UNIQUE,active INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
 CREATE TABLE IF NOT EXISTS stations(id INTEGER PRIMARY KEY,business INTEGER REFERENCES businesses,venue TEXT,rate INTEGER,plan TEXT,online INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS rentals(id TEXT PRIMARY KEY,business INTEGER REFERENCES businesses,station INTEGER,bay INTEGER,status TEXT,body TEXT);
 CREATE UNIQUE INDEX IF NOT EXISTS occupied ON rentals(station,bay) WHERE status='active';
 CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY,business INTEGER,rental TEXT,kind TEXT,gross INTEGER,commission INTEGER,processing INTEGER,net INTEGER,posted INTEGER,UNIQUE(rental,kind),CHECK(net=gross-commission-processing));
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,business INTEGER,actor INTEGER,action TEXT,subject TEXT,at INTEGER);`);
 const one=(q,...args)=>db.prepare(q).get(...args),all=(q,...args)=>db.prepare(q).all(...args),run=(q,...args)=>db.prepare(q).run(...args);
 const atomic=fn=>{db.exec("BEGIN IMMEDIATE");try{const result=fn();db.exec("COMMIT");return result}catch(e){db.exec("ROLLBACK");throw e}};
 const issue=(business,name,role)=>{const key=secret();run("INSERT INTO users(business,name,role,token) VALUES(?,?,?,?)",business,name,role,digest(key));return key};
 const add=name=>run("INSERT INTO businesses(name) VALUES(?)",name).lastInsertRowid;
 const station=(b,name,plan)=>run("INSERT INTO stations(business,venue,rate,plan) VALUES(?,?,300,?)",b,name,plan).lastInsertRowid;
 function setup(){
 if(one("SELECT id FROM businesses LIMIT 1"))return;
 return atomic(()=>{
 const demo=add("Harbor Charging"),second=add("City Stations");
 station(demo,"Harbor Café","standard");station(demo,"Northside Gym","starter");station(second,"City Hotel","standard");
 return {admin:issue(null,"NevaRed","admin"),operator:issue(demo,"Harbor operator","operator"),viewer:issue(demo,"Harbor analyst","viewer"),second:issue(second,"City operator","operator")};
 });
 }
 function login(key){
 check(typeof key==="string"&&key.length===64);
 const u=one("SELECT id FROM users WHERE token=? AND active=1",digest(key));check(u);
 const token=secret();run("DELETE FROM sessions WHERE expires<=?",Date.now());
 run("INSERT INTO sessions VALUES(?,?,?)",digest(token),u.id,Date.now()+8*3600000);
 return token;
 }
 function access(token){
 check(typeof token==="string" && token.length===64);
 const u=one("SELECT u.id,u.name,u.role,u.business FROM users u JOIN sessions s ON s.uid=u.id WHERE s.token=? AND s.expires>? AND u.active=1",digest(token),Date.now());
 check(u);return u;
 }
 function execute(token,data={}){
 const u=access(token),admin=u.role==="admin",op=data.action||"view";
 if(op==="logout"){run("DELETE FROM sessions WHERE token=?",digest(token));return {signedOut:true}}
 const list=()=>admin?all("SELECT id,name FROM businesses ORDER BY id"):all("SELECT id,name FROM businesses WHERE id=?",u.business);
 let b=admin?Number(data.business||list()[0].id):u.business;
 check(!data.business||Number(data.business)===b);
 let newKey;
 if(op!=="view")atomic(()=>{
 check(u.role!=="viewer");
 const adminOnly=["create","invite","revoke","plan","station"].includes(op);
 check(!adminOnly||admin);
 check(run("UPDATE businesses SET revision=revision+1 WHERE id=? AND revision=?",b,data.revision??-1).changes===1);
 let subject="";
 if(op==="create"){
 b=add(text(data.name));newKey=issue(b,"Operator","operator");subject=String(b);
 }else if(op==="invite"){
 check(["operator","viewer"].includes(data.role));newKey=issue(b,text(data.name),data.role);subject=data.role;
 }else if(op==="revoke"){
 check(run("UPDATE users SET active=0 WHERE id=? AND business=? AND active=1",data.uid,b).changes===1);
 run("DELETE FROM sessions WHERE uid=?",data.uid);subject=String(data.uid);
 }else if(op==="station"){
 check(Object.hasOwn(prices.plans,data.plan));subject=String(station(b,text(data.venue),data.plan));
 }else{
 const s=one("SELECT * FROM stations WHERE id=? AND business=?",data.station,b);check(s);subject=String(s.id);
 if(op==="plan"){
 check(Object.hasOwn(prices.plans,data.plan));run("UPDATE stations SET plan=? WHERE id=? AND business=?",data.plan,s.id,b);
 }else if(op==="rate"){
 check(Number.isInteger(data.rate)&&data.rate>=25&&data.rate<=3000);
 run("UPDATE stations SET rate=?,venue=? WHERE id=? AND business=?",data.rate,text(data.venue),s.id,b);
 }else if(op==="power"){
 run("UPDATE stations SET online=1-online WHERE id=? AND business=?",s.id,b);
 }else if(["start","jam","decline"].includes(op)){
 check(s.online && Number.isInteger(data.bay)&&data.bay>=1&&data.bay<=8);
 check(!one("SELECT id FROM rentals WHERE station=? AND bay=? AND status='active' AND business=?",s.id,data.bay,b));
 const r=pickup(s,data.bay,randomUUID(),op,Date.now());
 run("INSERT INTO rentals VALUES(?,?,?,?,?,?)",r.rental,b,s.id,r.bay,r.status,JSON.stringify(r));subject=r.rental;
 }else{
 check(["return","failure","refund"].includes(op));
 const found=one("SELECT body FROM rentals WHERE business=? AND station=? AND id=?",b,s.id,data.rental);check(found);
 let r=JSON.parse(found.body);subject=r.rental;
 const refund=op==="refund";
 if(!refund){check(s.online);r=finish(r,data.minutes,op)}
 if(r.status==="paid"){
 const row=entry(r,refund);
 if(!refund)r.processor=terminalPlan(r);
 run("INSERT INTO ledger(business,rental,kind,gross,commission,processing,net,posted) VALUES(?,?,?,?,?,?,?,?)",b,r.rental,refund?"refund":"rental",row.gross,row.commission,row.processing,row.net,Date.now());
 if(refund)r.status="refunded";
 }else check(!refund);
 run("UPDATE rentals SET status=?,body=? WHERE business=? AND id=?",r.status,JSON.stringify(r),b,r.rental);
 }
 }
 run("INSERT INTO audit(business,actor,action,subject,at) VALUES(?,?,?,?,?)",b,u.id,op,subject,Date.now());
 });
 const tenant=one("SELECT * FROM businesses WHERE id=?",b);check(tenant);
 const totals=one("SELECT coalesce(sum(gross),0) gross,coalesce(sum(commission),0) commission,coalesce(sum(processing),0) processing,coalesce(sum(net),0) net FROM ledger WHERE business=?",b);
 const rentals=all("SELECT body FROM rentals WHERE business=? ORDER BY status='active' DESC,rowid DESC LIMIT 100",b).map(x=>JSON.parse(x.body));
 return {user:u,tenant,businesses:list(),newKey,totals,rentals,stations:all("SELECT * FROM stations WHERE business=? ORDER BY id",b),ledger:all("SELECT * FROM ledger WHERE business=? ORDER BY id DESC LIMIT 100",b),audit:all("SELECT a.at,a.action,a.subject,u.name FROM audit a JOIN users u ON u.id=a.actor WHERE a.business=? ORDER BY a.id DESC LIMIT 50",b),users:admin?all("SELECT id,name,role FROM users WHERE business=? AND active=1",b):[]};
 }
 return {setup,login,execute,close:()=>db.close()};
}
