const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {build,day,saleDay}=require('../sales-summary.js');
const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('async function r85ReadAll('),end=html.indexOf('function exportOwnerReport()',start);
assert(start>=0&&end>start);
const date='2026-11-03';
const order=(id,business_date,amount,status='delivered')=>({id,order_no:'SV-'+id,channel:'delivery',status,business_date,actual_amount:amount,actual_qty:amount/30,area:'North'});
const fixtures={
 orders:[...Array.from({length:1200},(_,i)=>order('old'+i,'2026-09-01',30)),order('prior','2026-10-31',300),order('current',date,420),order('future','2026-12-01',900)],
 order_items:[{id:'i-current',order_id:'current',ordered_qty:14,delivered_qty:14,unit_price:30,line_total:420}],
 payments:[{id:'p-prior',order_id:'prior',amount:120,payment_method:'cash',received_at:'2026-11-03T02:00:00Z'},{id:'p-current',order_id:'current',amount:200,payment_method:'gcash',received_at:'2026-11-03T04:00:00Z'},{id:'p-other',order_id:'old0',amount:30,payment_method:'cash',received_at:'2026-10-01T02:00:00Z'}],
 credit_collections:[{id:'col',credit_account_id:'acct',amount:50,payment_method:'bank_transfer',business_date:'2026-11-03'}],
 credit_charges:[{id:'charge-old',order_id:'prior',credit_account_id:'acct',amount:300,posted_at:'2026-10-31'},{id:'charge-current',order_id:'current',credit_account_id:'acct',amount:220,posted_at:'2026-11-03'}],
 employees:[],audit_logs:[]
};
let transferred=0;const calls=[];
function from(table){
 const filters=[];let startRow=0,endRow=499;
 const api={
 select(){return api},order(){return api},range(a,b){startRow=a;endRow=b;return api},
 in(col,ids){filters.push(r=>ids.includes(r[col]));calls.push([table,'in',col,ids.length]);return api},
 gte(col,val){filters.push(r=>String(r[col]||'')>=val);calls.push([table,'gte',col]);return api},
 lt(col,val){filters.push(r=>String(r[col]||'')<val);calls.push([table,'lt',col]);return api},
 or(exp){calls.push([table,'or',exp]);if(exp.startsWith('and(business_date.gte.')){
   const m=exp.match(/business_date.gte.(\d{4}-\d{2}-\d{2}).*business_date.lte.(\d{4}-\d{2}-\d{2})/);
   assert(m);filters.push(r=>!r.business_date||(r.business_date>=m[1]&&r.business_date<=m[2]));
  }else{const m=exp.match(/business_date.lte.(\d{4}-\d{2}-\d{2})/);assert(m);filters.push(r=>!r.business_date||r.business_date<=m[1]);}return api},
 then(resolve,reject){const result=fixtures[table].filter(row=>filters.every(f=>f(row))).slice(startRow,endRow+1);transferred+=result.length;return Promise.resolve({data:result,error:null}).then(resolve,reject)}
 };return api;
}
const fields={r85Tab:3,r85Orders:[],r85Items:[],r85Payments:[],r85Collections:[],r85AllCollections:[],r85Audit:[],r85Employees:[],
 r94LoadSequence:0,r85DailyVisible:50,r85TransactionVisible:50,r85TransactionPageKey:'',
 window:{r94SalesData:null},currentEmployeeRole:'owner',
 $:id=>({value:id==='r85From'?'2026-11-01':id==='r85To'?'2026-11-03':'',innerHTML:''}),
 r85Warn(){},r85DailyLoading(){},r85OrderDate:o=>o.business_date||o.created_at,r85Completed:o=>o.status==='delivered',
 r85Display(...args){throw Error('Report unexpectedly failed: '+args[3])},r85Render(){},
 db:{from},SolavidaSales:{build,day,saleDay}};
vm.createContext(fields);
vm.runInContext(html.slice(start,end),fields);
(async()=>{
 await fields.loadOwnerReports();
 const expected=build({orders:fixtures.orders,payments:fixtures.payments,collections:fixtures.credit_collections,charges:fixtures.credit_charges,from:'2026-11-01',to:'2026-11-03'});
 const got=fields.window.r94SalesData;
 assert(got,'report loaded');
 for(const key of ['sales','tc','payments','current','previous','credit'])assert.equal(got[key],expected[key],key+' parity');
 assert.deepEqual(JSON.parse(JSON.stringify(got.methods)),expected.methods);
 assert.equal(fields.r85Orders.length,1);
 assert.equal(fields.r85Items.length,1);
 assert(calls.some(c=>c[0]==='orders'&&c[1]==='or'),'database-side business-date filtering');
 assert(calls.some(c=>c[0]==='payments'&&c[1]==='gte'),'database-side receipt-date filtering');
 assert(calls.some(c=>c[0]==='order_items'&&c[1]==='in'),'relevant order items only');
 assert(transferred<70,'transferred only relevant rows instead of 1200+ historical orders');
 console.log('PASS scoped loading, previous-sale payments, outstanding historical credit, full financial parity; transferred '+transferred+' records with 1200 unrelated older orders');
})().catch(e=>{console.error(e);process.exit(1)});
