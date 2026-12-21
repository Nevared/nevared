// Simulation only. No credentials or network transport. The agreed rental rate
// and plan are copied at pickup so later changes never reprice an active rental.
import prices from "../pricing.json" with {type:"json"};
import {transition} from "../commerce/rental.js";
export function pickup(s,bay,id,mode,now){
 const consent={kind:"consent",at:now,version:"simulation-1",accepted:true,station:s.id,pack:s.id+"-"+bay,rental:id,deadline:now+86400000,maxRent:3000,replacement:3000};
 let r=transition(null,consent);
 const send=(kind,props={})=>r=transition(r,{kind,at:now,rental:id,...props});
 if(mode==="decline")send("failed");
 else{
 send("authorize",{intent:"sim_"+id,expires:now+86400000*2,limit:3000});
 if(mode==="jam"){send("unlock_failed");send("released",{intent:r.intent})}
 else send("dispense",{pack:r.pack,station:s.id});
 }
 return {...r,bay,started:now,plan:s.plan,rate:s.rate,business:s.business,venue:s.venue,commission:prices.plans[s.plan].commission};
}
export function finish(r,minutes,mode){
 if(!Number.isInteger(minutes)||minutes<1||minutes>10080||r.status!=="active")throw Error("Check duration or rental status.");
 const at=r.started+minutes*60000,amount=Math.min(r.maxRent,Math.ceil(minutes/30)*r.rate);
 if(at>=r.deadline || at>=r.expires)return {...r,at,minutes,status:"review_late"};
 let next=transition(r,{kind:"return",at,rental:r.rental,amount,pack:r.pack,eligible:true});
 next=transition(next,{kind:"capture",at,rental:r.rental,amount,intent:r.intent});
 next=transition(next,{kind:mode==="failure"?"failed":"settled",at,rental:r.rental,amount,intent:r.intent});
 return {...next,minutes};
}
export function entry(r,reverse=false){
 if(r.status!=="paid")throw Error("Only settled simulations can be posted.");
 const gross=r.amount,commission=Math.round(gross*r.commission/100),
 processing=reverse ? 0 : Math.round(gross*Math.round(prices.readerPercent*100)/10000)+prices.readerCents;
 const sign=reverse?-1:1;
 return {gross:gross*sign,commission:commission*sign,processing,net:(gross-commission)*sign-processing};
}
// Local representation of a connected-account Terminal payment. No live IDs accepted.
export function terminalPlan(r){
 const posting=entry(r);
 const context="sim_business_"+r.business;
 return {
 context,
 authorize:{amount:r.limit,currency:"usd",payment_method_types:["card_present"],capture_method:"manual"},
 capture:{amount_to_capture:r.amount,application_fee_amount:posting.commission},
 refund:{payment_intent:r.intent,refund_application_fee:true},
 key:r.idempotencyKey
 };
}
