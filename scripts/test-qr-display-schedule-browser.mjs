import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {projectBC5} from '../src/bc5MenuProjection.mjs';
import {readFileSync} from 'node:fs';
import {emptyQrBuilder} from '../src/qrMenuBuilder.mjs';
process.env.VITE_SUPABASE_URL='https://qr-schedule-fixture.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY='anonymous-test-key';
const html=(guest)=>`<meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="root"></div><script type="module">
  import React from '/node_modules/.vite/deps/react.js';
  import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
  import View from '/src/${guest?'QRMenu':'QRMenuBuilderAdmin'}.jsx';
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(View));
</script>`;
const server=await createServer({appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{include:['react','react-dom/client']},plugins:[{name:'qr-schedule-fixture',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{const path=req.url.split('?')[0];if(!['/fixture-admin','/fixture-menu'].includes(path))return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await vite.transformIndexHtml(req.url,html(path==='/fixture-menu')));});
}}]});
const items=projectBC5(JSON.parse(readFileSync(new URL('../src/bc5InPlaceCatalogue.json',import.meta.url))));
const breakfast=items.find(p=>/səhər|breakfast|завтрак/iu.test(Object.values(p.categoryNames||{}).join(' ')))?.category;
assert(breakfast);
const nBreakfast=items.filter(p=>p.category===breakfast).length;
const lunch=items.find(p=>/salads|салаты/iu.test(Object.values(p.categoryNames||{}).join(' ')))?.category;
assert(lunch&&lunch!==breakfast);
const nLunch=items.filter(p=>p.category===lunch).length;
let draft={revision:0,document:emptyQrBuilder()},live=null;
async function setWheelTime(page,row,label,value){
  const trigger=row.getByRole('button',{name:new RegExp('^'+label+':')});
  await trigger.click();
  const box=page.getByRole('dialog',{name:label,exact:true});
  const [hour,minute]=value.split(':');
  await box.getByRole('listbox',{name:'Часы'}).getByRole('option',{name:hour,exact:true}).click();
  await box.getByRole('listbox',{name:'Минуты'}).getByRole('option',{name:minute,exact:true}).click();
  await box.getByRole('button',{name:'Готово'}).click();
  assert.match(await trigger.textContent(),new RegExp(value));
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 await server.listen();
 const url='http://127.0.0.1:'+server.httpServer.address().port;
 const context=await browser.newContext({locale:'ru-RU',viewport:{width:390,height:844}});
 const issues=[];
 await context.route('https://qr-schedule-fixture.supabase.co/**',async route=>{
   const target=new URL(route.request().url());
   const endpoint=target.pathname.split('/').at(-1);
   const branch=target.searchParams.get('branch_code');
   let json=[];
   if(endpoint==='rms_qr_builder_save'){
     const q=route.request().postDataJSON();
     assert.equal(q.p_branch,'BC5');assert.equal(q.p_revision,draft.revision);
     draft={revision:draft.revision+1,document:q.p_document};
     if(q.p_publish)live=structuredClone(draft);
     json=draft.revision;
   }else if(endpoint==='rms_qr_builder_draft'&&branch==='eq.BC5')json=draft.revision?[draft]:[];
   else if(endpoint==='rms_qr_builder_live'&&branch==='eq.BC5')json=live?[live]:[];
   await route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
 });
 await context.route('https://**/*',r=>r.request().url().startsWith('https://qr-schedule-fixture.supabase.co/')?r.fallback():r.abort());
 const admin=await context.newPage();
 admin.on('pageerror',e=>issues.push(e.message));
 await admin.goto(url+'/fixture-admin');
 await admin.getByRole('button',{name:'Категории',exact:true}).click();
 const categoryAdmin=admin.getByRole('region',{name:'Позиции в категории'});
 await categoryAdmin.getByRole('combobox').selectOption(breakfast);
 await categoryAdmin.getByRole('button',{name:'Время показа',exact:true}).click();
 const form=admin.getByRole('form',{name:'Расписание показа'});
 const categoryRow=(id)=>form.getByRole('listitem').filter({has:form.getByRole('button',{name:new RegExp(id,'i')})});
 const breakfastRow=categoryRow('завтрак');
 const lunchRow=categoryRow('салаты');
 assert(await form.getByRole('listitem').count()>5);
 assert.equal(await breakfastRow.getByRole('button',{name:/Без расписания/}).getAttribute('aria-expanded'),'true');
 await breakfastRow.getByRole('button',{name:'+ Интервал',exact:true}).click();
 await breakfastRow.getByRole('button',{name:'Сохранить в черновик',exact:true}).click();
 await form.getByRole('alert').waitFor();
 assert.equal(draft.revision,0);
 await setWheelTime(admin,breakfastRow,'Начало 1','09:00');
 await setWheelTime(admin,breakfastRow,'Окончание 1','13:00');
 await breakfastRow.getByRole('checkbox',{name:'Пн',exact:true}).check();
 await breakfastRow.getByLabel(/Позиция вне расписания/).fill('3');
 await lunchRow.getByRole('button',{name:/Без расписания/}).click();
 await lunchRow.getByRole('button',{name:'+ Интервал',exact:true}).click();
 await setWheelTime(admin,lunchRow,'Начало 1','12:00');
 await setWheelTime(admin,lunchRow,'Окончание 1','17:00');
 await lunchRow.getByRole('checkbox',{name:'Пн',exact:true}).check();
 for(let i=0;i<60&&await lunchRow.getByRole('button',{name:/Поднять:/}).isEnabled();i++){
   await lunchRow.getByRole('button',{name:/Поднять:/}).click();
 }
 await lunchRow.getByRole('button',{name:/Опустить:/}).click();
 await lunchRow.getByRole('button',{name:/Поднять:/}).click();
 await lunchRow.getByRole('button',{name:'Сохранить в черновик',exact:true}).click();
 await lunchRow.getByRole('status').waitFor();
 assert.equal(await lunchRow.getByRole('status').textContent(),'Сохранено в черновик');
 await admin.getByText('Черновик сохранён.',{exact:true}).waitFor();
 assert.deepEqual(draft.document.display_schedule.categories[breakfast],{priority:null,windows:[{days:[0],start:'09:00',end:'13:00'}],outside_position:3});
 assert.equal(draft.document.display_schedule.category_order[0],lunch);
 assert.equal(live,null);
 const guest=await context.newPage();
 guest.on('pageerror',e=>issues.push(e.message));
 await guest.clock.install({time:new Date('2026-11-30T04:58:30Z')});
 await guest.goto(url+'/fixture-menu?branch=BC5');
 const cards=guest.locator('.product-card'),tabs=guest.locator('.categories button');
 await cards.first().waitFor();
 assert.equal(await cards.count(),items.length);
 await admin.getByRole('button',{name:'Опубликовать BC5',exact:true}).click();
 await admin.getByText('Меню BC5 опубликовано.').waitFor();
 await admin.reload();
 await admin.getByRole('button',{name:'Расписание показа',exact:true}).click();
 assert.equal(await breakfastRow.getByLabel(/Позиция вне расписания/).inputValue(),'3');
 await guest.reload();
 await cards.first().waitFor();
 assert.equal(await cards.count(),items.length);
 assert.match(await tabs.nth(2).textContent(),/завтрак/i); // before window
 await guest.clock.fastForward(90_000);
 assert.equal(await cards.count(),items.length);
 assert.match(await tabs.first().textContent(),/завтрак/i);
 const firstTitle=async()=>(await cards.first().locator('h3').textContent()).trim().toLocaleLowerCase('ru');
 const menuNames=category=>items.filter(p=>p.category===category).map(p=>(p.snapshotCopy?.ru?.name||p.name).trim().toLocaleLowerCase('ru'));
 assert(menuNames(breakfast).includes(await firstTitle()));
 await tabs.first().click();
 assert.equal(await cards.count(),nBreakfast);
 await cards.first().locator('button.food-photo').click();
 await guest.locator('.modal-close').waitFor();
 await guest.clock.fastForward(181*60*1000);
 assert.match(await tabs.first().textContent(),/салаты/i);  // overlapping windows follow the manual order
 assert.match(await tabs.nth(1).textContent(),/завтрак/i);
 await guest.clock.fastForward(59*60*1000);
 assert.equal(await cards.count(),nBreakfast);
 assert.equal(await guest.locator('.modal-close').count(),1);
 assert.match(await tabs.nth(2).textContent(),/завтрак/i);  // exact #3 after 13:00
 assert.match(await tabs.first().textContent(),/салаты/i);
 await guest.locator('.modal-close').click();
 await guest.locator('.modal-close').waitFor({state:'detached'});
 await guest.getByRole('button',{name:'Категории',exact:true}).click();
 await guest.getByRole('dialog',{name:'Категории',exact:true}).getByRole('button',{name:'Все',exact:true}).click();
 assert.equal(await cards.count(),items.length);
 assert(menuNames(lunch).includes(await firstTitle()));
 assert.deepEqual(issues,[]);
 console.log('QR builder and guest: list, arrows, validation, draft/publish, persist, overlap, exact position, active modal passed.');
}finally{await browser.close();await server.close();}
