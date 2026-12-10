import {createHash} from 'node:crypto';
import {billingState,scoutAllowed,reserveCredit,markCredit} from './billing.mjs';
// Disabled until explicitly configured and tested. No tools, purchases or writes to user content.
const hash=x=>createHash('sha256').update(x).digest('hex');
const MODEL='gpt-5.4-mini';
const dailyPerAccount=5,dailyGlobal=20;
const rules={
 solvaai:'You are SolvaAI, a business planning assistant for SolvaHub merchants. Help with practical planning and drafting. Do not claim to have published, deployed, changed records, sent messages, made payments or executed code. Do not request passwords, payment credentials, government IDs, or API secrets.',
 scout:'You are Scout, SolvaHub’s shopping companion. Help with general shopping questions and comparison criteria. You have no live product catalog in this initial pilot. Never invent prices, sellers, discounts, availability, reviews or links. For actual offers direct users to the existing published catalog search.'
};
export default async ({req,res,error})=>{
 const reply=(data,status=200)=>res.json(data,status);
 if(process.env.W1_ENABLED!=='true'||!process.env.OPENAI_API_KEY)return reply({error:'AI pilot disabled'},503);
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 const jwt=req.headers['x-appwrite-user-jwt'],key=req.headers['x-appwrite-key'],endpoint=process.env.APPWRITE_FUNCTION_API_ENDPOINT,project=process.env.APPWRITE_FUNCTION_PROJECT_ID;
 if(!jwt||!key||!endpoint||!project)return reply({error:'Authentication required'},401);
 const allowed=(process.env.W1_PILOT_USER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean);
 if(!allowed.length)return reply({error:'AI pilot disabled'},503);
 async function appwrite(path,{method='GET',body,caller=false}={}){
  const r=await fetch(endpoint.replace(/\/$/,'')+path,{method,headers:{'X-Appwrite-Project':project,...(caller?{'X-Appwrite-JWT':jwt}:{'X-Appwrite-Key':key}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(3500)});
  if(!r.ok){const e=new Error('Backend operation failed');e.status=r.status;throw e}return r.json();
 }
 try{
  const account=await appwrite('/account',{caller:true});
  if(!account.$id||account.status===false||!allowed.includes(account.$id))return reply({error:'Pilot access required'},403);
  const b=req.bodyJson||{},assistant=b.assistant,prompt=typeof b.prompt==='string'?b.prompt.trim():'';
  if(!Object.hasOwn(rules,assistant)||!prompt||prompt.length>2000)return reply({error:'Select an assistant and enter 1–2000 characters'},400);
  if(assistant==='solvaai'&&account.prefs?.solvahubMode!=='merchant')return reply({error:'Switch to Merchant mode first'},403);
  if(assistant==='scout'&&account.prefs?.solvahubMode==='merchant')return reply({error:'Switch to Buyer mode first'},403);
  // Basic secret detection is not a complete privacy filter. Pilot users must avoid sensitive information.
  if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|\b(?:\d[ -]?){13,19}\b/i.test(prompt))return reply({error:'Remove potential secrets or payment information'},400);
  const entitlement=await billingState(appwrite,account.$id);
  if(assistant==='scout'&&!scoutAllowed(entitlement.tier))return reply({error:'Scout requires active Platinum or Diamond membership'},403);
  if(assistant==='solvaai'&&entitlement.credits<1)return reply({error:'AI credits required'},402);
  if(assistant==='solvaai'&&(typeof b.requestId!=='string'||!/^[a-zA-Z0-9_-]{16,80}$/.test(b.requestId)))return reply({error:'Unique request ID required'},400);
  const day=new Date().toISOString().slice(0,10),subjectHash=hash(account.$id),path='/tablesdb/solvahub/tables/ai_usage_slots/rows';
  async function reserve(scope,subject,limit){
   for(let slot=0;slot<limit;slot++){
    const rowId=hash(day+':'+scope+':'+subject+':'+slot).slice(0,36);
    try{await appwrite(path,{method:'POST',body:{rowId,data:{day,scope,assistant,subjectHash:subject},permissions:[]}});return true}
    catch(e){if(e.status!==409)throw e}
   }return false
  }
  // Atomic unique rows cap attempts across concurrent requests. Failed attempts consume a slot.
  if(!await reserve('account',subjectHash,dailyPerAccount)||!await reserve('global',hash('global'),dailyGlobal))return reply({error:'Daily AI pilot limit reached'},429);
  let credit=null;
  if(assistant==='solvaai'){credit=await reserveCredit(appwrite,account.$id,b.requestId,hash);if(credit.duplicate)return reply({error:'Request already reserved; check credit history'},409)}
  try{
  const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:MODEL,instructions:rules[assistant],input:prompt,max_output_tokens:500,store:false}),redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('AI provider unavailable');
  const result=await response.json();
  const text=(result.output||[]).flatMap(x=>x.type==='message'?(x.content||[]):[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n').trim();
  if(!text)throw Error('No completed text response');
  if(credit)await markCredit(appwrite,credit.id,'completed');
  return reply({text,assistant,model:MODEL,usage:{inputTokens:result.usage?.input_tokens??null,outputTokens:result.usage?.output_tokens??null},creditsCharged:credit?1:0});
  }catch(e){if(credit){try{await markCredit(appwrite,credit.id,'refund_pending')}catch{}}return reply({error:'AI response unavailable; any reserved credit requires reconciliation'},502)}
 }catch(e){error('W1 gateway operation failed');return reply({error:'AI request not completed'},e.status===401?401:e.status===403?403:503)}
};