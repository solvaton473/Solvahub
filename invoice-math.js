(function(root){
'use strict';
function cents(value){const s=String(value??'').trim();if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))throw Error('Enter amounts with up to two decimal places.');const [a,b='']=s.split('.');return Number(a)*100+Number(b.padEnd(2,'0'))}
function date(value){const s=String(value);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error('Enter a valid date.');return s}
function calculate(lines,discount=0,tax=0){
 if(!Array.isArray(lines)||lines.length<1||lines.length>30)throw Error('Enter between 1 and 30 line items.');
 const result=lines.map(l=>{const description=String(l.description??'').trim(),quantity=Number(l.quantity),unitMinor=l.unitMinor;if(!description||description.length>150||!Number.isSafeInteger(quantity)||quantity<1||quantity>10000||!Number.isSafeInteger(unitMinor)||unitMinor<0||unitMinor>999999999)throw Error('Check each line item.');const totalMinor=quantity*unitMinor;if(!Number.isSafeInteger(totalMinor)||totalMinor>1000000000)throw Error('Line amount is too large.');return {description,quantity,unitMinor,totalMinor}});
 const subtotalMinor=result.reduce((n,l)=>n+l.totalMinor,0);if(subtotalMinor>1000000000||!Number.isSafeInteger(discount)||discount<0||discount>subtotalMinor||!Number.isSafeInteger(tax)||tax<0||tax>1000000000)throw Error('Check discount and tax amounts.');
 const totalMinor=subtotalMinor-discount+tax;if(totalMinor>1000000000)throw Error('Invoice amount is too large.');
 return {lines:result,subtotalMinor,discountMinor:discount,taxMinor:tax,totalMinor};
}
function money(minor,currency){if(!['XCD','USD'].includes(currency)||!Number.isSafeInteger(minor))throw Error('Invalid currency or amount');return currency+' '+(minor/100).toFixed(2)}
root.SolvaInvoiceMath={cents,date,calculate,money};
})(typeof window==='object'?window:globalThis);