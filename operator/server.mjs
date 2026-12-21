// Standalone on this computer only. Nothing in this directory goes into dist.
import http from 'node:http';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {workspace} from './workspace.mjs';
import {snapshot} from '../tools/recovery.mjs';
const assets=new Map([['/',['operator/index.html','text/html']],['/app.js',['operator/app.js','text/javascript']],['/style.css',['operator/style.css','text/css']],['/type.woff2',['node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2','font/woff2']],['/8.webp',['store/studio/8-main-480.webp','image/webp']],['/bolt.svg',['store/studio/bolt.svg','image/svg+xml']]]);
export function server(lab){
 let failures=0,minute=0;
 return http.createServer(async(req,res)=>{
 const host='127.0.0.1:'+req.socket.localPort;
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex');
 res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
 res.setHeader('Referrer-Policy','no-referrer');
 const reply=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
 try{
 if(req.headers.host!==host)return reply(403,{});
 if(req.method==='GET' && assets.has(req.url)){
 const [file,type]=assets.get(req.url);const body=fs.readFileSync(file);res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(body);
 }
 if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json'||!['/login','/work'].includes(req.url))return reply(403,{});
 let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return reply(413,{})}
 const data=JSON.parse(body);
 if(req.url==='/login'){
 const now=Math.floor(Date.now()/60000);if(now!==minute){minute=now;failures=0}
 if(failures>=20)return reply(429,{});
 try{return reply(200,{token:lab.login(data.key)})}catch{failures++;return reply(401,{})}
 }
 const token=req.headers.authorization?.replace(/^Bearer /,"");
 try{return reply(200,lab.execute(token,data))}catch{return reply(data.action==="view"?401:409,{})}
 }catch{return reply(400,{})}
 }).on("close",()=>lab.close());
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 process.umask(0o077);fs.mkdirSync('.local/operator',{recursive:true,mode:0o700});
 const file='.local/operator/simulation.db',db=workspace(file),keys=db.setup();
 if(keys)fs.writeFileSync('.local/operator/access.txt',Object.entries(keys).map(([name,key])=>name+"    "+key).join("\n")+"\n",{flag:"wx",mode:0o600});
 const backup=()=>snapshot(file,'.local/operator/archives','.local/keys/operator-recovery.key');
 backup();setInterval(()=>{try{backup()}catch{console.error("Local backup failed. Check disk and access.")}},86400000).unref();
 server(db).listen(4535,'127.0.0.1',()=>console.log("NevaRed Operator simulator on http://127.0.0.1:4535/ · Keys in .local/operator/access.txt"));
}
