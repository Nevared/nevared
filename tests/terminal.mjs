// Exercise the installed Stripe SDK with an in-memory transport only.
// No Stripe credentials, external calls, hardware, connected accounts or real funds.
import Stripe from "stripe";
import test from "node:test";
import assert from "node:assert/strict";
import {pickup,finish,terminalPlan} from "../operator/ledger.mjs";
for(const plan of ["standard","starter"])test("Offline Stripe Terminal request sequence · "+plan,async()=>{
 const r=finish(pickup({business:7,plan,rate:300,id:24,venue:"Kiosk"},3,"example","start",100),60,"return");
 const p=terminalPlan(r);
 const calls=[];
 const stripe=new Stripe("offline-test-only",{
 maxNetworkRetries:0,
 httpClient:Stripe.createFetchHttpClient(async(url,options)=>{
 const path=new URL(url).pathname;
 const headers=new Headers(options.headers);
 calls.push({path,account:headers.get("stripe-account"),key:headers.get("idempotency-key"),body:new URLSearchParams(options.body)});
 const id=path.includes("/readers/")?"tmr_local":path.endsWith("/refunds")?"re_local":r.intent;
 return new Response(JSON.stringify({id,livemode:false}),{status:200,headers:{"content-type":"application/json","request-id":"offline"}})
 })
 });
 const options=step=>({stripeAccount:p.context,idempotencyKey:step+"-"+r.rental});
 const intent=await stripe.paymentIntents.create(p.authorize,options("hold"));
 await stripe.terminal.readers.processPaymentIntent("tmr_local",{payment_intent:intent.id},options("reader"));
 await stripe.testHelpers.terminal.readers.presentPaymentMethod("tmr_local",{type:"card_present"},options("present"));
 await stripe.paymentIntents.capture(intent.id,p.capture,options("capture"));
 await stripe.refunds.create(p.refund,options("refund"));
 assert.equal(calls.length,5);
 assert(calls.every(c=>c.account==="sim_business_7"));
 assert.equal(calls[0].body.get("amount"),"3000");
 assert.equal(calls[0].body.get("capture_method"),"manual");
 assert.equal(calls[1].body.get("payment_intent"),r.intent);
 assert.equal(calls[3].key,p.key);
 assert.equal(calls[3].body.get("amount_to_capture"),"600");
 assert.equal(calls[3].body.get("application_fee_amount"),plan==="standard"?"60":"180");
 assert.equal(calls[4].body.get("refund_application_fee"),"true");
 assert.equal(new Set(calls.map(c=>c.key)).size,5);
});
