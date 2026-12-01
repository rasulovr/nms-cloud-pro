import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {projectBC5} from '../src/bc5MenuProjection.mjs';
import {emptyQrBuilder} from '../src/qrMenuBuilder.mjs';

process.env.VITE_SUPABASE_URL='https://qr-info-fixture.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY='anonymous-test-key';
const menuId='ab7a06c4-a585-498a-80aa-61e8214994bd';
const starter=JSON.parse(readFileSync(new URL('../src/qrStarterPreview.json',import.meta.url)));
const rows=projectBC5(JSON.parse(readFileSync(new URL('../src/bc5InPlaceCatalogue.json',import.meta.url))));
const photoRow=rows.find(x=>x.image&&x.id);
const bc5={...emptyQrBuilder(),offer:{enabled:true,seconds:12,product_id:photoRow.id,image:'/menu/starter-cappuccino.jpg',titles:{ru:'Тестовая заставка'}}};
let draft=starter,live=starter,rev=1,liveRev=1,votes=0,myScore=null;
const pageHtml=(guest)=>`<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>html,body{margin:0}.before,.after{height:500px}</style><div class="before"></div><div id="root"></div><div class="after"></div>
<script type="module">
import React from '/node_modules/.vite/deps/react.js';
import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
import Entry from '/src/${guest?'QRMenu':'QRMenuBuilderAdmin'}.jsx';
const extra=new URLSearchParams(location.search).get('fixtureExtra');
ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(Entry,extra?{initialBranch:extra,extraMenu:{id:extra,name:'Demo Cafe'}}:{initialBranch:'BC5'}));
</script>`;
const vite=await createServer({appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{include:['react','react-dom/client']},plugins:[{name:'fixture',configureServer(s){
  s.middlewares.use(async(req,res,next)=>{const path=req.url.split('?')[0];if(!['/admin','/guest'].includes(path))return next();
    res.setHeader('content-type','text/html; charset=utf-8');res.end(await s.transformIndexHtml(req.url,pageHtml(path==='/guest')));});
}}]});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try {
  await vite.listen();
  const url='http://127.0.0.1:'+vite.httpServer.address().port;
  const context=await browser.newContext({locale:'ru-RU',viewport:{width:1220,height:850}});
  await context.route('https://**/*',async route=>{
    if(!route.request().url().startsWith(process.env.VITE_SUPABASE_URL+'/'))return route.abort();
    const endpoint=new URL(route.request().url()).pathname.split('/').at(-1);
    const method=route.request().method();
    const body=method==='POST'?route.request().postDataJSON():null;
    let json=[];
    if(endpoint==='rms_qr_builder_draft')json=[{revision:1,document:bc5}];
    if(endpoint==='rms_qr_builder_live')json=[{revision:1}];
    if(endpoint==='rms_extra_qr_read')json=[{document:draft,revision:rev,live_revision:liveRev}];
    if(endpoint==='rms_extra_qr_save'){
      assert.equal(body.p_branch,menuId);assert.equal(body.p_revision,rev);
      rev++;draft=body.p_document;if(body.p_publish){live=draft;liveRev=rev;}json=rev;
    }
    if(endpoint==='rms_extra_qr_published')json=[{branch_name:'Demo Cafe',document:live,revision:liveRev}];
    if(endpoint==='rms_extra_qr_rating'){
      assert.equal(body.p_menu,menuId);assert.ok(live.items[body.p_item]);assert.match(body.p_voter,/^[a-f0-9-]{36}$/);
      if(body.p_score!=null){myScore=body.p_score;votes=1;}
      json=[{votes,average_score:myScore,my_score:myScore}];
    }
    await route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
  const nav=page.getByRole('navigation',{name:'Конструктор'});
  await page.goto(url+'/admin');
  const splash=page.locator('[data-qr-extra-preview] > .qr-day-offer-overlay');
  await splash.waitFor();
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).overflow),'hidden');
  const bounds=await splash.boundingBox(),preview=await page.locator('[data-qr-extra-preview]').boundingBox();
  assert.ok(bounds.x>=preview.x&&bounds.width<=preview.width+1);
  await page.mouse.move(8,700);
  await page.mouse.wheel(0,450);
  await page.waitForFunction(()=>window.scrollY>150,{},{timeout:2500});
  await splash.click();await splash.waitFor({state:'detached'});
  assert.equal(await nav.getByRole('button',{name:'Рейтинг'}).count(),0);
  await page.goto(url+'/admin?fixtureExtra='+menuId);
  await nav.getByRole('button',{name:'Info',exact:true}).click();
  await page.getByLabel('Часы работы').fill('09:00–23:00');
  await page.getByLabel('Имя гостевой сети Wi‑Fi').fill('Guest Wi-Fi');
  await page.getByLabel('Пароль гостевой сети Wi‑Fi').fill('test pass');
  await page.getByLabel('Instagram').fill('@testcafe');
  await page.getByRole('button',{name:'Сохранить в черновик'}).click();
  await page.getByText('Черновик сохранён.',{exact:true}).waitFor();
  assert.equal(live.venue_info,undefined);
  await nav.getByRole('button',{name:'Рейтинг'}).click();
  const enabled=page.getByRole('checkbox',{name:'Показывать рейтинг блюд'});
  assert.equal(await enabled.isChecked(),false);
  await enabled.check();await page.getByRole('button',{name:'Сохранить в черновик'}).click();
  await page.getByText('Черновик сохранён.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Опубликовать Demo Cafe'}).click();
  await page.getByText('Меню Demo Cafe опубликовано.',{exact:true}).waitFor();
  await page.goto(url+'/guest?extra_menu='+menuId);
  await page.locator('.main-nav').getByRole('button',{name:'Инфо',exact:true}).click();
  await page.getByText('09:00–23:00',{exact:true}).waitFor();
  await page.getByText('Guest Wi-Fi',{exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Instagram'}).getAttribute('href'),'https://www.instagram.com/testcafe');
  await page.locator('.main-nav').getByRole('button',{name:'Меню',exact:true}).click();
  await page.locator('.product-card .food-photo').first().click();
  await page.getByText('Пока нет оценок').waitFor();
  await page.getByRole('button',{name:'Оценка 4 из 5'}).click();
  await page.getByText('4,0 / 5 · 1',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Оценка 4 из 5'}).getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
  console.log('PASS browser: BC5 wheel scroll with active bounded splash; independent Info draft and publication; enabled per-dish stars submit and update UI');
} finally {await browser.close();await vite.close();}
