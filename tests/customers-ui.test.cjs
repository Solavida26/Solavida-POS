const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({headless: true, ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox']} : {})});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', async route => {
      const url=route.request().url();
      if(url.startsWith('file:'))return route.continue();
      if(url.includes('supabase-js'))return route.fulfill({contentType:'text/javascript',body:'window.supabase={createClient:()=>window.testDb}'});
      return route.abort();
    });
    await page.addInitScript(() => {
      const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
      const get=k=>parts.find(p=>p.type===k).value;
      const now=new Date(get('year')+'-'+get('month')+'-'+get('day')+'T12:00:00+08:00');
      const date=days=>days===null?null:new Date(now.getTime()-days*86400000).toISOString();
      const customer=(id,days,area,type,extra={})=>({id,full_name:'Sample '+id,active:true,mobile:'09170000000',address:'Sample delivery address',area,customer_type:type,last_order_at:date(days),loyalty_points:0,...extra});
      window.fixture={
        customers:[
          customer('today',0,'North','residential'),
          customer('six',6,'North','residential'),
          customer('seven',7,'North','residential'),
          customer('fourteen',14,'Central','establishment'),
          customer('fifteen',15,'North','residential'),
          customer('sixteen',16,'North','residential',{full_name:'Sample sixteen '+ 'VeryLongUnspacedName'.repeat(12),address:'LongAddressWithoutAnySpaces'.repeat(40)}),
          customer('twentynine',29,'South','establishment'),
          customer('thirty',30,'North','establishment'),
          customer('thirtyone',31,'South','residential'),
          customer('unknown',null,'Central','outlet'),
          customer('recent-delivery',45,'Central','residential')
        ],
        orders:[{id:'o-recent',order_no:'SV-SAMPLE',customer_id:'recent-delivery',status:'delivered',created_at:date(2),delivered_at:date(1),actual_qty:1,actual_amount:35}],
        credit_accounts:[],credit_charges:[],credit_collections:[],customer_prices:[]
      };
      window.queryCalls=[];
      const query=table=>{
        const obj={then:resolve=>Promise.resolve({data:window.fixture[table]||[],error:null}).then(resolve)};
        for(const method of ['select','order','eq','gte','lte','lt','or','range','in','limit','is','not'])obj[method]=(...args)=>{window.queryCalls.push([table,method,...args]);return obj;};
        return obj;
      };
      window.testDb={from:query,rpc:async()=>({data:[],error:null}),auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};
    });
    await page.goto('file://'+path.resolve(__dirname,'../index.html'));
    await page.evaluate(async()=>{
      document.getElementById('login').classList.add('hidden');
      document.getElementById('app').classList.remove('hidden');
      document.querySelectorAll('#app>main>section').forEach(el=>el.classList.add('hidden'));
      document.getElementById('customers').classList.remove('hidden');
      document.querySelectorAll('#mainTabs .tab').forEach(el=>el.classList.toggle('active',el.dataset.tab==='customers'));
      document.getElementById('employee').textContent='Sample Owner • owner';
      window.currentEmployeeRole='owner';
      await loadCustomerModule();
    });
    const rows=page.locator('#customerRows tr');
    const last=page.locator('#customerLastOrderFilter');
    const area=page.locator('#customerAreaFilter');
    const type=page.locator('#customerTypeFilter');
    const search=page.locator('#customerSearch');
    const count=page.locator('#customerCount');
    const days=async()=>await rows.locator('td:nth-child(6)').allTextContents();
    const expectRows=async(expected)=>{
      assert.equal(await rows.count(),expected);
      assert.equal(await count.innerText(),expected+' customer'+(expected===1?'':'s'));
    };
    await expectRows(11);
    assert.equal(await rows.locator('.customer-days-alert').count(),4);
    await last.selectOption('red');
    await expectRows(4);assert.equal(await rows.locator('.customer-days-alert').count(),4);
    assert.deepEqual(await days(),['16 days','29 days','30 days','31 days']);
    await last.selectOption('7');await expectRows(7);
    await last.selectOption('15');await expectRows(5);
    assert.deepEqual(await days(),['15 days','16 days','29 days','30 days','31 days']);
    await last.selectOption('30');await expectRows(2);
    assert.deepEqual(await days(),['30 days','31 days']);
    await last.selectOption('no-date');await expectRows(1);
    assert.deepEqual(await days(),['—']);
    await last.selectOption('red');
    await area.selectOption('North');await expectRows(2);
    await type.selectOption('residential');await expectRows(1);
    assert.deepEqual(await days(),['16 days']);
    await search.fill('not-a-customer');await expectRows(0);assert.equal(await page.locator('#customerEmpty').isVisible(),true);
    await search.fill('sixteen');await expectRows(1);
    await rows.getByRole('button',{name:'View',exact:true}).click();
    assert.equal(await page.locator('#customerProfileModal').isVisible(),true);
    assert.match(await page.locator('#customerProfileContent .customer-profile-summary').innerText(),/16/);
    await page.locator('#customerProfileContent .customer-close').click();
    assert.equal(await page.locator('#customerProfileModal').isVisible(),false);
    await last.selectOption('');await area.selectOption('');await type.selectOption('');await search.fill('');await expectRows(11);
    for (const width of [1920,1440,1366,1280,1024,844,390]) {
      await page.setViewportSize({width,height:900});
      const metrics=await page.locator('#customers .customer-table-wrap').evaluate(w=>{
        const table=w.querySelector('table'),row=table.querySelector('tbody tr'),name=row.cells[0],btn=row.querySelector('button');
        const wRect=w.getBoundingClientRect(),b=btn.getBoundingClientRect();
        return {wrap:w.clientWidth,scroll:w.scrollWidth,tableWidth:table.getBoundingClientRect().width,name:name.getBoundingClientRect().width,display:getComputedStyle(table).display,viewLeft:b.left,viewRight:b.right,wrapLeft:wRect.left,wrapRight:wRect.right,pageWidth:document.documentElement.scrollWidth,viewport:window.innerWidth};
      });
      assert.ok(metrics.scroll<=metrics.wrap+1,'Customer list overflow at '+width+': '+JSON.stringify(metrics));
      assert.ok(metrics.pageWidth<=metrics.viewport+1,'Page overflow at '+width+': '+JSON.stringify(metrics));
      assert.ok(metrics.viewLeft>=metrics.wrapLeft-1&&metrics.viewRight<=metrics.wrapRight+1,'View not within list at '+width);
      if(metrics.display==='table'){
        assert.ok(metrics.name/metrics.tableWidth<=.27,'Name column too wide at '+width);
        const longRow=rows.filter({hasText:'Sample sixteen'});
        assert.ok((await longRow.boundingBox()).height<115,'Long name/address created an excessively tall row at '+width);
        assert.match(await longRow.locator('.customer-name-cell strong').getAttribute('title'),/VeryLongUnspacedName/);
      }
      else assert.equal(metrics.display,'block');
      console.log('PASS layout '+width+'px: '+metrics.display+', list '+metrics.wrap+'px, no horizontal scrolling');
      if(width===1440&&process.env.CUSTOMER_SCREENSHOT)await page.screenshot({path:process.env.CUSTOMER_SCREENSHOT});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS customer layout, existing red threshold, inclusive 7/15/30, no-date filter, combined area/type/search, filter counts, zero results and View profile without database writes');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
