// Server-managed entitlements. Never trust account preferences for payment status.
export function tierOf(row,now=Date.now()){
 if(!row||row.status!=='active'||!['gold','platinum','diamond'].includes(row.tier))return 'basic';
 const expiry=Date.parse(row.validUntil);return Number.isFinite(expiry)&&expiry>now?row.tier:'basic';
}
export function scoutAllowed(tier){return ['platinum','diamond'].includes(tier)}
const root='/tablesdb/solvahub/tables/';
const path=(table,id)=>root+table+'/rows'+(id?'/'+encodeURIComponent(id):'');
export async function billingState(api,id){
 async function read(table){try{return await api(path(table,id))}catch(e){if(e.status===404)return null;throw e}}
 const [membership,wallet]=await Promise.all([read('buyer_memberships'),read('ai_wallets')]);
 return {tier:tierOf(membership),validUntil:membership?.validUntil??null,credits:Number.isSafeInteger(wallet?.balance)&&wallet.balance>0?wallet.balance:0};
}
export async function reserveCredit(api,accountId,requestId,hash){
 const id=hash(accountId+':'+requestId).slice(0,36);
 const existing=async()=>{try{return await api(path('ai_credit_requests',id))}catch(e){if(e.status===404)return null;throw e}};
 if(await existing())return {duplicate:true,id};
 const tx=await api('/tablesdb/transactions',{method:'POST',body:{ttl:60}}),transactionId=tx.$id;
 if(!transactionId)throw Error('Transaction unavailable');
 try{
  await api(path('ai_wallets',accountId)+'/balance/decrement',{method:'PATCH',body:{value:1,min:0,transactionId}});
  await api(path('ai_credit_requests'),{method:'POST',body:{rowId:id,data:{accountId,status:'reserved',units:1},permissions:[],transactionId}});
  await api(path('ai_credit_ledger'),{method:'POST',body:{rowId:id,data:{accountId,units:-1,kind:'reservation',reference:id},permissions:[],transactionId}});
  await api('/tablesdb/transactions/'+encodeURIComponent(transactionId),{method:'PATCH',body:{commit:true}});
  return {id,duplicate:false};
 }catch(e){
  // Commit could have succeeded despite a transport error. Never call the model or retry a debit on uncertainty.
  try{await api('/tablesdb/transactions/'+encodeURIComponent(transactionId),{method:'PATCH',body:{rollback:true}})}catch{}
  throw e
 }
}
export async function markCredit(api,id,status){
 if(!['completed','refund_pending'].includes(status))throw Error('Invalid status');
 await api(path('ai_credit_requests',id),{method:'PATCH',body:{data:{status}}});
}
