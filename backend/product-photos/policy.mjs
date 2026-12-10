export const LIMITS=Object.freeze({starter:3,essential:5,professional:7,enterprise:10});
export function merchantTier(row,now=Date.now()){
 if(row?.status!=='active'||!Object.hasOwn(LIMITS,row.tier)||row.tier==='starter')return 'starter';
 const expires=Date.parse(row.validUntil);return Number.isFinite(expires)&&expires>now?row.tier:'starter';
}
export function photoLimit(row,now=Date.now()){return LIMITS[merchantTier(row,now)]}
export function proposedGallery(current,next,plan,now=Date.now()){
 if(!Array.isArray(current)||!Array.isArray(next)||new Set(next).size!==next.length||next.some(x=>typeof x!=='string'||! /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(x)))throw Error('Invalid photo identifiers');
 const limit=photoLimit(plan,now);
 // After a downgrade, allow only removals/reordering until the gallery fits.
 if(next.length>limit&&(next.length>current.length||next.some(id=>!current.includes(id))))throw Error('Photo allowance exceeded');
 return {fileIds:[...next],limit,canPublish:next.length<=limit};
}
