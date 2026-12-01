import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {projectBC5} from '../src/bc5MenuProjection.mjs';
import {emptyQrBuilder,qrBuilderOverlay} from '../src/qrMenuBuilder.mjs';

process.env.VITE_SUPABASE_URL='https://qr-offer-fixture.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY='anonymous-test-key';
const html=(guest)=>`<meta charset="utf-8"><meta name="viewport" content="width=device-width"><main id="root"></main><script type="module">
 import React from '/node_modules/.vite/deps/react.js';
 import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
 import View from '/src/${guest?'QRMenu':'QRMenuBuilderAdmin'}.jsx';
 ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(View));
</script>`;
const server=await createServer({appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{include:['react','react-dom/client']},plugins:[{name:'qr-offer-fixture',configureServer(vite){
 vite.middlewares.use(async(req,res,next)=>{const path=req.url.split('?')[0];if(!['/admin','/qr-menu'].includes(path))return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await vite.transformIndexHtml(req.url,html(path==='/qr-menu')));});
}}]});
const base=projectBC5(JSON.parse(readFileSync(new URL('../src/bc5InPlaceCatalogue.json',import.meta.url))));
const burger=qrBuilderOverlay(base,emptyQrBuilder(),'BC5').find(p=>p.id==='new:4:truffle-burger');
assert(burger?.image);
const live={revision:1,document:{...emptyQrBuilder(),offer:{enabled:true,product_id:burger.id,seconds:5,image:'',titles:{},descriptions:{}}}};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 await server.listen();
 const url='http://127.0.0.1:'+server.httpServer.address().port;
 const pics=process.env.QR_PREVIEW_FIXTURE_PHOTO;
 const desktop=await browser.newContext({viewport:{width:1450,height:900},locale:'ru-RU'});
 let saves=0,errors=[];
 const routes=async c=>{
   await c.route('https://**/*',async r=>{
     const target=new URL(r.request().url());
     if(target.hostname==='qr-offer-fixture.supabase.co'){
       const endpoint=target.pathname.split('/').at(-1);
       if(endpoint==='rms_qr_builder_save')saves++;
       const json=['rms_qr_builder_draft','rms_qr_builder_live'].includes(endpoint)?[live]:[];
       return r.fulfill({json,headers:{'access-control-allow-origin':'*'}});
     }
     if(r.request().resourceType()==='image'&&(target.pathname.endsWith(burger.image.split('/').at(-1))||target.hostname==='preview.example')&&pics)return r.fulfill({path:pics,contentType:'image/jpeg'});
     return r.abort();
   });
 };
 await routes(desktop);
 const page=await desktop.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'/admin');
 // Exercise the actual Preview tab before the dedicated offer editor.
 for(const size of [{width:1450,height:900},{width:390,height:844}]){
   await page.setViewportSize(size);
   await page.goto(url+'/admin');
   const previewShell=page.locator('[data-qr-extra-preview]');
   const splash=previewShell.getByRole('button',{name:'Закрыть предложение дня'});
   await splash.waitFor();
   const frame=await previewShell.boundingBox(), overlay=await splash.boundingBox();
   assert.ok(Math.abs(overlay.x-frame.x-1)<1);
   assert.ok(Math.abs(overlay.y-frame.y-1)<1);
   assert.ok(Math.abs(overlay.width-frame.width+2)<1);
   assert.ok(overlay.height<=Math.min(size.height,frame.height));
   assert.equal(await splash.evaluate(x=>getComputedStyle(x).position),'absolute');
   const nav=page.getByRole('navigation',{name:'Конструктор'});
   const categories=nav.getByRole('button',{name:'Категории',exact:true});
   await categories.click({trial:true});
   if(size.width>400)await splash.click();
   await splash.waitFor({state:'hidden',timeout:7000});
   await previewShell.locator('.product-card').first().waitFor();
 }
 await page.setViewportSize({width:1450,height:900});
 await page.getByRole('button',{name:'Спецпредложение',exact:true}).click();
 const preview=page.getByRole('region',{name:'Предпросмотр заставки'});
 const stage=preview.locator('.qb-offer-preview-stage');
 await stage.getByText('Трюфельный бургер',{exact:true}).waitFor();
 if(pics)await stage.locator('img').evaluate(img=>img.decode());
 if(process.env.QR_PREVIEW_SCREENSHOT)await page.locator('.qb-studio').screenshot({path:process.env.QR_PREVIEW_SCREENSHOT,animations:'disabled'});
 const stageBounds=await stage.boundingBox();
 const overlayBounds=await stage.locator('button').boundingBox();
 assert.equal(Math.round(overlayBounds.width),Math.round(stageBounds.width));
 assert.equal(Math.round(overlayBounds.height),Math.round(stageBounds.height));
 await preview.getByRole('button',{name:'EN',exact:true}).click();
 await stage.getByText('Truffle Burger',{exact:true}).waitFor();
 await preview.getByRole('button',{name:'AZ',exact:true}).click();
 await stage.getByText('Trüfel Burger',{exact:true}).waitFor();
 await preview.getByRole('button',{name:'RU',exact:true}).click();
 await page.getByRole('textbox',{name:'Заголовок, необязательно RU'}).fill('Заголовок черновика');
 await page.getByRole('textbox',{name:'Текст, необязательно RU'}).fill('Описание черновика');
 await stage.getByText('Описание черновика',{exact:true}).waitFor();
 await stage.getByText('Заголовок черновика',{exact:true}).waitFor();
 await page.getByRole('textbox',{name:'Отдельное фото, необязательно'}).fill('https://preview.example/new.jpg');
 await stage.locator('img[src="https://preview.example/new.jpg"]').waitFor();
 await page.getByRole('textbox',{name:'Отдельное фото, необязательно'}).fill('http://preview.example/invalid.jpg');
 await stage.getByText('Проверь адрес фотографии.').waitFor();
 await page.getByRole('textbox',{name:'Отдельное фото, необязательно'}).fill('');
 await page.getByRole('spinbutton',{name:'Секунд'}).fill('3');
 await page.getByRole('checkbox',{name:'Показывать гостям'}).uncheck();
 await preview.getByText('Показ гостям выключен. Время показа: 3 сек.').waitFor();
 await preview.getByRole('button',{name:'Проверить таймер'}).click();
 await stage.getByText('Заголовок черновика',{exact:true}).waitFor();
 await stage.getByText('Заставка закрыта. Гость увидит меню.').waitFor({timeout:4500});
 await preview.getByRole('button',{name:'Проверить таймер'}).click();
 await stage.getByRole('button',{name:'Закрыть предложение дня'}).click();
 await stage.getByText('Заставка закрыта. Гость увидит меню.').waitFor({timeout:2000});
 assert.equal(saves,0,'preview made no database writes');
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 const phone=await browser.newContext({viewport:{width:390,height:844},locale:'ru-RU'});
 await routes(phone);
 const guest=await phone.newPage();
 guest.on('pageerror',e=>errors.push(e.message));
 await guest.goto(url+'/qr-menu?branch=BC5');
 const guestOverlay=guest.getByRole('button',{name:'Закрыть предложение дня'});
 await guestOverlay.waitFor();
 assert.deepEqual(await guestOverlay.boundingBox(),{x:0,y:0,width:390,height:844});
 await guestOverlay.click();
 await guestOverlay.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
 console.log('PASS live draft preview, RU/AZ/EN fallback, photo override and invalid URL, timer/replay and click, no writes, mobile sizing, existing guest overlay.');
}finally{await browser.close();await server.close();}
