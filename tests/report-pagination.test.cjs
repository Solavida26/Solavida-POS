const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const a = html.indexOf('let r85TransactionVisible=50');
const b = html.indexOf('function r85CloseCorrection()', a);
assert(a >= 0 && b > a, '50-at-a-time report implementation present');
const elements = {
 r85Transactions:{hidden:false, children:[], querySelector(sel){return this.children.find(x=>x.id===sel.slice(1))||null;},appendChild(x){this.children.push(x);}},
 reports:{classList:{toggle(){} }},
 r85TransactionSearch:{value:''},r85TransactionCount:{textContent:''},r85TransactionBody:{innerHTML:''},
 r85From:{value:'2026-11-01'},r85To:{value:'2026-11-30'}
};
const context = {
 r85Tab:3,
 r85Orders:Array.from({length:125},(_,i)=>({id:'o'+i,order_no:'SV-'+i,business_date:'2026-11-10',status:'delivered',channel:'delivery',actual_amount:30,customer:{full_name:i===75?'Unique Customer':'Customer '+i}})),
 r85Payments:[],r85AllCollections:[],
 $:id=>elements[id],
 document:{createElement(){return {id:'',innerHTML:'',style:{cssText:''},querySelector(){return this._button||(this._button={onclick:null})}};}},
 r85OrderDate:o=>o.business_date,
 r85ShortOrderNo:s=>s,
 r85N:v=>Number(v||0),
 r85Money:n=>'₱'+Number(n).toFixed(2),
 r85Label:s=>String(s||''),
 esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;'),
};
vm.createContext(context);
vm.runInContext(html.slice(a,b),context);
const countRows=()=> (elements.r85TransactionBody.innerHTML.match(/<tr>/g)||[]).length;
context.r85ManageRender();
assert.equal(countRows(),50,'only 50 rows initially rendered');
assert.match(elements.r85TransactionCount.textContent,/Showing 50 of 125/);
const loadMore=()=>elements.r85Transactions.children[0].querySelector('button').onclick();
loadMore();
assert.equal(countRows(),100,'second batch renders 100 total');
loadMore();
assert.equal(countRows(),125,'all rows displayed by third batch');
assert.match(elements.r85Transactions.children[0].innerHTML,/All matching transactions displayed/);
elements.r85TransactionSearch.value='Unique Customer';
context.r85ManageRender();
assert.equal(countRows(),1,'filter searches all 125 records rather than first 50');
assert.match(elements.r85TransactionCount.textContent,/Showing 1 of 1/);
elements.r85TransactionSearch.value='';
context.r85ManageRender();
assert.equal(countRows(),50,'search change resets display to 50');
elements.r85From.value='2026-11-02';
context.r85ManageRender();
assert.equal(countRows(),50,'date change resets display to 50');
console.log('PASS 50-row initial render, incremental loads, all-record search, date/search reset; no data writes');
