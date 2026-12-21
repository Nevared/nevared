// Local SQLite practice and restore only. Does not access Cloudflare or upload files.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const header=Buffer.from('NRSQL01');
function validate(file){
 const db=new DatabaseSync(file,{readOnly:true});
 try{if(db.prepare("PRAGMA integrity_check").get().integrity_check!=="ok")throw Error("Integrity check failed");}
 finally{db.close()}
}
export function restore(archive,keyPath,destination){
 const buf=fs.readFileSync(archive);
 if(!buf.subarray(0,header.length).equals(header))throw Error("Unknown backup format");
 const decrypt=createDecipheriv("aes-256-gcm",fs.readFileSync(keyPath),buf.subarray(header.length,header.length+12));
 decrypt.setAAD(header);decrypt.setAuthTag(buf.subarray(-16));
 const bytes=Buffer.concat([decrypt.update(buf.subarray(header.length+12,-16)),decrypt.final()]);
 fs.writeFileSync(destination,bytes,{flag:'wx',mode:0o600});
 validate(destination);
}
export function snapshot(source,folder,keyPath){
 fs.mkdirSync(folder,{recursive:true,mode:0o700});
 fs.mkdirSync(path.dirname(keyPath),{recursive:true,mode:0o700});
 if(!fs.existsSync(keyPath))fs.writeFileSync(keyPath,randomBytes(32),{flag:'wx',mode:0o600});
 const temp=fs.mkdtempSync(path.join(folder,'verify-'));
 try{
 const plain=path.join(temp,'snapshot.db');
 const db=new DatabaseSync(source,{readOnly:true});
 try{db.prepare("VACUUM INTO ?").run(plain)}finally{db.close()}
 validate(plain);
 const iv=randomBytes(12),encrypt=createCipheriv("aes-256-gcm",fs.readFileSync(keyPath),iv);
 encrypt.setAAD(header);
 const payload=Buffer.concat([header,iv,encrypt.update(fs.readFileSync(plain)),encrypt.final(),encrypt.getAuthTag()]);
 const dest=path.join(folder,path.basename(source)+'-'+Date.now()+'.nrb');
 const pending=path.join(temp,"pending.nrb");
 fs.writeFileSync(pending,payload,{flag:"wx",mode:0o600});
 restore(pending,keyPath,path.join(temp,'verified.db'));
 fs.linkSync(pending,dest);
 return dest;
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const key='.local/keys/preview-recovery.key';
 if(process.argv[2]==="restore")restore(process.argv[3],key,process.argv[4]);
 else if(process.argv[2]==="backup")console.log(snapshot('.local/v3-preview.db','.local/archives',key));
 else throw Error("Choose backup or restore ARCHIVE NEW_FILE");
}
