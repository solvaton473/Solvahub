// Run from repository root: node tests/invoice-math.test.cjs
'use strict';
const assert=require('node:assert/strict');
require('../invoice-math.js');
const m=globalThis.SolvaInvoiceMath;

const line=(unitMinor=100,quantity=1,description='Service')=>({description,unitMinor,quantity});
const tests=[
['decimal conversion',()=>m.cents('0.01')===1&&m.cents('12.3')===1230&&m.cents('9999999.99')===999999999],
['reject bad currency amounts',()=>['-1','1.001','1e3','NaN',''].every(x=>reject(()=>m.cents(x)))],
['exact totals',()=>{const t=m.calculate([line(1999,3),line(101,2)],100,250);return t.subtotalMinor===6199&&t.totalMinor===6349}],
['discount bounds',()=>reject(()=>m.calculate([line()],101))&&reject(()=>m.calculate([line()],-1))],
['quantity and price bounds',()=>[line(100,0),line(100,1.5),line(-1),line(1.5),line(100,10001),line(100,1,' ')].every(x=>reject(()=>m.calculate([x])))],
['line limit and overflow',()=>reject(()=>m.calculate([]))&&reject(()=>m.calculate(Array.from({length:31},()=>line())))&&reject(()=>m.calculate([line(999999999,2)]))],
['tax bounds',()=>reject(()=>m.calculate([line()],0,-1))&&reject(()=>m.calculate([line(999999999)],0,2))],
['date validation',()=>m.date('2024-02-29')==='2024-02-29'&&['2026-02-29','2026-04-31','2026-13-01','10/12/2026'].every(x=>reject(()=>m.date(x)))],
['currency formatting',()=>m.money(1234,'XCD')==='XCD 12.34'&&m.money(1,'USD')==='USD 0.01'&&reject(()=>m.money(1,'EUR'))],
['zero-total invoice',()=>m.calculate([line()],100).totalMinor===0]
];
function reject(f){try{f();return false}catch{return true}}
const results=tests.map(([name,fn])=>({name,passed:fn()}));
for(const result of results){assert.ok(result.passed,result.name);console.log('PASS '+result.name)}
console.log(results.length+' invoice arithmetic checks passed.');
