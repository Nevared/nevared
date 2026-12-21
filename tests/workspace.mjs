import {workspace} from "../operator/workspace.mjs";
import {server} from "../operator/server.mjs";
import {once} from "node:events";
import {chromium,webkit} from "playwright";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import fs from 'node:fs';
const lab=workspace(),keys=lab.setup(),app=server(lab).listen(0,"127.0.0.1");
await once(app,"listening");
const origin="http://127.0.0.1:"+app.address().port;
const browser=process.argv.includes("--webkit")?await webkit.launch():await chromium.launch({channel:"chrome"});
const axe=fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"),"utf8");
fs.mkdirSync("test-results",{recursive:true});
try{
 for(const width of [1440,390,320]){
 const p=await browser.newPage({viewport:{width,height:width===1440?930:844},reducedMotion:"reduce"});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 p.setDefaultTimeout(6500);
 await p.goto(origin+"/");
 const check=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 await check();
 await p.fill("[name=key]",keys.admin);await p.click("#login button");await p.waitForSelector(".bays");
 await p.evaluate(axe);const scan=async()=>{const result=await p.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]));assert.deepEqual(result,[]);};
 await check();await scan();
 await p.locator('[data-op=pickup] button').first().click();
 await p.locator('[data-op=finish] button').first().click();await p.waitForSelector('[data-op=finish]',{state:"detached"});
 await p.waitForFunction(()=>document.querySelector('.metrics').innerText.includes('$5.19')||document.querySelector('.metrics').innerText.includes('$10.38')||document.querySelector('.metrics').innerText.includes('$15.57'));
 await p.waitForFunction(()=>!document.getElementById("notice").innerText);
 await p.evaluate(()=>window.scrollTo(0,0));
 await p.screenshot({path:"test-results/operator-"+width+".png",fullPage:true});
 for(const t of ["Rentals","Statements","History","Access"]){
 await p.click('[data-tab="'+t+'"]');await check();if(width===390)await scan();
 }
 await p.selectOption("[name=company]","2");await p.getByRole("heading",{name:"City Stations"}).waitFor();
 assert.equal(await p.locator(".metrics b").first().innerText(),"$0.00");
 await p.click('[data-action=logout]');await p.waitForSelector("#login form");
 assert.deepEqual(errors,[]);await p.close();console.log("Operator access, virtual rental, settlement, history and isolation passed",width);
 }
}finally{await browser.close();app.close()}
