const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{const u=r.request().url();if(u.startsWith('file:'))return r.continue();if(u.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:'window.supabase={createClient:()=>window.testDb}'});return r.abort();});
  await page.addInitScript(()=>{
   const NativeDate=Date;window.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:['2026-12-28T08:00:00Z']));}static now(){return new NativeDate('2026-12-28T08:00:00Z').getTime();}};
   const o=(id,business_date,amount,qty,area,more={})=>({id,business_date,channel:'delivery',status:'delivered',actual_amount:amount,actual_qty:qty,area,...more});
   window.fixture={orders:[
    ...Array.from({length:1001},(_,i)=>o('north-'+String(i).padStart(4,'0'),'2026-12-01',35,1,'North',{payment_status:i%2?'paid':'credit'})),
    o('central','2026-12-28',70,2,'Central'),o('south','2026-12-27',105,3,'South'),
    o('walk','2026-12-03',50,2,'North',{channel:'walk_in',status:'paid'}),
    o('fallback',null,35,1,null,{delivered_at:'2026-11-30T16:00:00Z',customer:{area:'North'}}),
    o('prior','2026-11-30',999,99,'North'),o('future','2026-12-29',999,99,'South'),
    o('pending','2026-12-28',999,99,'Central',{status:'pending'}),o('cancelled','2026-12-28',999,99,'North',{status:'cancelled'}),
    o('legacy-prior',null,999,99,'North',{created_at:'2026-11-30T15:59:59Z'}),
    o('january','2027-01-01',120,4,'South'),o('january-future','2027-01-02',999,99,'North')
   ],credit_collections:[{id:'col',business_date:'2026-12-28',amount:50000,payment_method:'cash'}],staff_dashboard_today:[{report_date:'2026-12-29',total_sales:999,total_qty_delivered:99}],staff_dashboard_payments_today:[{}]};
   window.calls=[];window.writes=[];
   const query=table=>{
    let filters=[],start=0,end=Infinity,monthly=false;
    const run=()=>{if(monthly&&window.failMonthly)return {data:null,error:{message:'Fixture read failure'}};const data=(window.fixture[table]||[]).filter(r=>filters.every(f=>f(r))).slice(start,end+1);return {data,error:null};};
    const q={then(resolve,reject){return Promise.resolve(run()).then(resolve,reject);},single:async()=>{const v=run();return {data:v.data?.[0]||null,error:v.error};},
     select(...a){window.calls.push([table,'select',...a]);return q;},order(...a){window.calls.push([table,'order',...a]);return q;},range(a,b){start=a;end=b;window.calls.push([table,'range',a,b]);return q;},eq(k,v){filters.push(r=>r[k]===v);return q;},
     or(exp){monthly=true;window.calls.push([table,'or',exp]);const match=exp.match(/business_date.gte.(\d{4}-\d{2}-\d{2}).*business_date.lte.(\d{4}-\d{2}-\d{2})/);if(!match)throw Error(exp);filters.push(r=>!r.business_date||(r.business_date>=match[1]&&r.business_date<=match[2]));return q;}
    };for(const m of ['gte','lte','lt','in','limit','is','not'])q[m]=()=>q;return q;
   };
   window.testDb={from:query,rpc:async(n,a)=>{window.writes.push([n,a]);return {data:null,error:null};},auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};
  });
  await page.goto('file://'+require('path').resolve(__dirname,'../index.html'));
  await page.evaluate(async()=>{window.currentEmployeeRole='owner';document.getElementById('login').classList.add('hidden');document.getElementById('app').classList.remove('hidden');document.querySelectorAll('#app>main>section').forEach(s=>s.classList.add('hidden'));document.getElementById('dashboard').classList.remove('hidden');await dashboard();});
  const chart=page.locator('#monthlyChart'),total=page.locator('#monthSales'),range=page.locator('#monthChartRange');
  assert.equal(await page.getByRole('heading',{name:'📊 Monthly Sales by Area'}).count(),1);
  assert.match(await range.innerText(),/December 1–28, 2026/);
  assert.equal(await total.innerText(),'₱35,295.00');
  assert.deepEqual(await chart.locator('.week-bar-label').allTextContents(),['North','South','Central','Walk-In']);
  assert.deepEqual(await chart.locator('.week-bar-value').allTextContents(),['₱35,070.00','₱105.00','₱70.00','₱50.00']);
  assert.deepEqual(await chart.locator('.week-bar-tc').allTextContents(),['1002 TC','3 TC','2 TC','2 TC']);
  assert.ok(await page.evaluate(()=>window.calls.some(c=>c[0]==='orders'&&c[1]==='range'&&c[2]===1000)),'all 1000+ matching rows loaded');
  assert.ok(await page.evaluate(()=>window.calls.some(c=>c[0]==='orders'&&c[1]==='or'&&c[2].includes('business_date.gte.2026-12-01')&&c[2].includes('business_date.lte.2026-12-28'))),'month ends on calendar date, not advanced business date');
  assert.equal(await page.locator('#sales').innerText(),'₱999.00','today KPI remains on business date');
  assert.equal(await chart.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  if(process.env.MTD_SCREENSHOT)await page.locator('.weekly-card').screenshot({path:process.env.MTD_SCREENSHOT});
  await page.evaluate(async()=>{window.fixture.orders.push({id:'other',business_date:'2026-12-28',channel:'delivery',status:'delivered',actual_amount:40,actual_qty:1,area:null});await loadMonthlyAreaChart('2026-12-28');});
  assert.equal(await total.innerText(),'₱35,335.00');
  assert.deepEqual(await chart.locator('.week-bar-label').allTextContents(),['North','South','Central','Walk-In','Other']);
  await page.evaluate(async()=>{await loadMonthlyAreaChart('2027-01-01');});
  assert.match(await range.innerText(),/January 1, 2027/);assert.equal(await total.innerText(),'₱120.00');
  assert.deepEqual(await chart.locator('.week-bar-value').allTextContents(),['₱0.00','₱120.00','₱0.00','₱0.00']);
  await page.evaluate(async()=>{window.failMonthly=true;await loadMonthlyAreaChart('2027-01-01');});assert.equal(await total.innerText(),'—');assert.match(await chart.innerText(),/Unable to load monthly sales/);
  await page.evaluate(async()=>{window.failMonthly=false;await loadMonthlyAreaChart('2026-12-28');});
  assert.equal(await total.innerText(),'₱35,335.00');assert.equal(await page.evaluate(()=>window.writes.length),0);
  assert.deepEqual(errors,[]);
  console.log('PASS month-to-date dashboard, exact Manila cutoff, 1000+ rows, current/previous/future dates, status filtering, unpaid sales, credit collection exclusion, area parity, null-date fallback, unassigned sales, rollover, error recovery, business-date daily KPI unchanged, no writes');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
