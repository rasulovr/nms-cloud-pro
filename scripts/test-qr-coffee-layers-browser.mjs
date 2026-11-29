import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {projectBC4} from '../src/bc4MenuProjection.mjs';
import {projectBC5} from '../src/bc5MenuProjection.mjs';
import {qrCoffeePhotoLayersFor} from '../src/qrCoffeePhotoLayers.mjs';

const catalogue=b=>JSON.parse(readFileSync(new URL('../src/'+b.toLowerCase()+'InPlaceCatalogue.json',import.meta.url)));
const project={BC4:projectBC4(catalogue('BC4')),BC5:projectBC5(catalogue('BC5'))};
const nativeCoffee=Object.entries({
  '7d849447-8b05-449a-8b78-17d3486ea1cf':'Эспрессо',
  'f050a2af-ccc1-4f27-97d6-1b1832068d77':'Американо',
  '9b18c2ad-da20-4a7c-a2ff-e85473aa73df':'Капучино',
  '438afd8d-4920-49f6-803d-263e94ac1811':'Латте',
  '06cc85aa-2c2e-408d-bd64-a9dcd7cce48c':'Раф'
}).map(([id,name])=>({id,name,category_name:'КОФЕ',description:'',price:5,image_url:'/menu/recovered/fallback.webp'}));
for(const [branch,items] of Object.entries(project)) {
  assert.equal(items.filter(p=>qrCoffeePhotoLayersFor(branch,p,'ru')).length,6);
  assert(items.filter(p=>/double|ice|tonik|grande/.test(p.id)).every(p=>!qrCoffeePhotoLayersFor(branch,p,'ru')));
}
assert.equal(qrCoffeePhotoLayersFor('OTHER',{...project.BC5.find(p=>p.id==='10:104:espresso')},'ru'),null);
for(const drink of ['espresso','americano','cappuccino','raf','latte','macchiato']) {
 const art=readFileSync(new URL('../public/menu/coffee-'+drink+'-cutaway-v2.webp',import.meta.url));
 assert.equal(art.toString('ascii',8,12),'WEBP');
 assert(art.length<65000);
}

process.env.VITE_SUPABASE_URL='https://qr-coffee-fixture.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY='anonymous-test-key';
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},cacheDir:'/tmp/qr-coffee-vite-cache'});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try {
 await server.listen();
 const url='http://127.0.0.1:'+server.httpServer.address().port;
 const context=await browser.newContext({locale:'ru-RU',viewport:{width:390,height:844}});
 await context.route('https://qr-coffee-fixture.supabase.co/**', route=>route.fulfill({
   json:route.request().url().endsWith('/qr_get_public_menu')?nativeCoffee:[],
   headers:{'access-control-allow-origin':'*'}
 }));
 const fallback=readFileSync(new URL('../public/menu/recovered/fallback.webp',import.meta.url));
 await context.route('https://**/*',r=>r.request().url().startsWith('https://qr-coffee-fixture.supabase.co/')?r.fallback():r.request().resourceType()==='image'?r.fulfill({body:fallback,contentType:'image/webp'}):r.abort());
 const pairs=[['Эспрессо','espresso'],['Американо','americano'],['Капучино','cappuccino'],[/^Раф(?: Кофе)?$/i,'raf'],[/^(?:Кофе )?Латте$/i,'latte']];
 for (const b of ['BC4','BC5','BC1','BC2','BISTRO']) {
   const page=await context.newPage();
   const requests=[];
   page.on('request',r=>{if(/coffee-.*-cutaway-v2/.test(r.url()))requests.push(r.url());});
   await page.goto(url+'/qr-menu?branch='+b);
   await page.locator('.product-card').first().waitFor({timeout:15000});
   const promo=page.getByRole('button',{name:'Закрыть предложение дня'});
   if(await promo.isVisible())await promo.click();
   assert.equal(requests.length,0);
   const drinks=['BC4','BC5'].includes(b)?[...pairs,[/^Эспрессо Макиато$/i,'macchiato']]:pairs;
   for(const [name,slug] of drinks) {
     const card=page.locator('.product-card').filter({has:page.getByRole('heading',{name,exact:true})});
     await card.first().locator('button.food-photo').click({timeout:12000});
     const modal=page.locator('.product-modal');
     const trigger=modal.getByRole('button',{name:'Открыть слои напитка'});
     const original=await modal.locator('.modal-photo img').first().getAttribute('src');
     assert(original&&!original.includes('-cutaway-v2'));
     await trigger.click();
     const viewer=page.locator('dialog.review-full-photo[open]');
     const photo=viewer.locator('svg.qr-coffee-cutaway');
     await photo.waitFor();
     const dimensions=await photo.evaluate(svg=>{const box=svg.getBoundingClientRect();return [box.x,box.width,box.height,innerWidth,innerHeight];});
     assert.equal(dimensions[0],0);assert.equal(dimensions[1],dimensions[3]);assert(dimensions[2]<=dimensions[4]);
     assert.match(await photo.locator('image').getAttribute('href'),new RegExp('coffee-'+slug+'-cutaway-v2.webp'));
     assert((await photo.locator('g text').count())>=2);
     assert.equal(await photo.locator(':scope > text').count(),0);
     if(slug==='cappuccino'||slug==='latte') assert.deepEqual(await photo.locator('g text').allTextContents(),['Молочная пенка','Молоко','Эспрессо']);
     if(slug==='americano') assert.deepEqual(await photo.locator('g text').allTextContents(),['Горячая вода','Эспрессо']);
     if(slug==='raf') assert.equal(await photo.getByText('Карамельный сироп',{exact:true}).count(),1);
     await viewer.getByRole('button',{name:'Закрыть фото'}).click();
     await viewer.waitFor({state:'detached'});
     assert.equal(await modal.locator('.modal-photo img').first().getAttribute('src'),original);
     await modal.locator('.modal-close').click();
     await modal.waitFor({state:'detached'});
   }
   assert.equal(new Set(requests).size,drinks.length);
   console.log('PASS '+b+' mapped hot coffees, lazy loading, full-width image, localized ingredient callouts, and original photo retained');
   await page.close();
 }
}finally{await browser.close();await server.close();}
