import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {starterDocument} from './generate-qr-starter.mjs';
process.env.VITE_SUPABASE_URL='https://qr-archive-fixture.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY='anonymous-test-key';
const html=`<meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="root"></div><script type="module">
import React from '/node_modules/.vite/deps/react.js';
import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
import Admin from '/src/RMSQRMenuAdmin.jsx';
import QRMenu from '/src/QRMenu.jsx';
const isGuest=location.pathname==='/fixture-menu';
ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(isGuest?QRMenu:Admin,{lang:'ru'}));</script>`;
const server=await createServer({appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{include:['react','react-dom/client']},plugins:[{name:'qr-archive-test',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{if(!['/fixture-admin','/fixture-menu'].includes(req.url.split('?')[0]))return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await vite.transformIndexHtml(req.url,html));});
}}]});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const id='71f5519f-22bb-4503-a9ec-18ac88132211';
let menu=null,readFail=false,archiveRequests=0,branchTitle=null,permanentCalls=0,guestRequests=[];
try {
  await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port;
  const ctx=await browser.newContext({viewport:{width:1200,height:800},locale:'ru-RU'});
  await ctx.route('https://**/*',r=>r.request().url().startsWith('https://qr-archive-fixture.supabase.co/')?r.fallback():r.abort());
  await ctx.route('https://qr-archive-fixture.supabase.co/**',async route=>{
    const endpoint=new URL(route.request().url()).pathname.split('/').at(-1);
    if(route.request().frame().url().includes('/fixture-menu?')) guestRequests.push(endpoint);
    let json=[],status=200;
    if(endpoint==='rms_security_is_protected_admin')json=true;
    if(endpoint==='rms_extra_qr_list_v2')json=menu?[menu]:[];
    if(endpoint==='rms_extra_qr_create_from_starter'){
      const body=route.request().postDataJSON();
      assert.equal(body.p_name,'Тестовое меню');
      assert.equal(menu,null);
      menu={id,name:body.p_name,item_count:8,live:false,purge_at:null};json=id;
    }
    if(endpoint==='rms_qr_branch_menu_name'){
      const body=route.request().postDataJSON();
      assert.equal(body.p_branch,'BC5');
      json=branchTitle=body.p_name;
    }
    if(endpoint==='rms_qr_tables' && branchTitle && new URL(route.request().url()).searchParams.get('table_number')==='eq.__QR_BRANCH_MENU_V1__'){
      json=[{branch_id:'BC5',qr_code_url:JSON.stringify({branch_name:branchTitle})}];
    }
    if(endpoint==='rms_extra_qr_name'){
      const body=route.request().postDataJSON();
      assert.equal(body.p_branch,id);
      menu={...menu,name:body.p_name};json=id;
    }
    if(endpoint==='rms_extra_qr_read'){
      assert.equal(route.request().postDataJSON().p_branch,id);
      if(readFail){readFail=false;json={message:'Fixture: failed to load'};status=500;}
      else json=[{revision:1,document:starterDocument(),live_revision:null}];
    }
    if(endpoint==='rms_extra_qr_published')json=menu?.live&&!menu.purge_at?[{document:starterDocument(),branch_name:menu.name}]:[];
    if(endpoint==='rms_extra_qr_delete_archived'){
      permanentCalls++;
      assert.equal(route.request().postDataJSON().p_branch,id);
      assert.ok(menu?.purge_at);
      json=id;menu=null;
    }
    if(endpoint==='rms_extra_qr_set_archived'){
      archiveRequests++;
      const {p_branch,p_archived}=route.request().postDataJSON();assert.equal(p_branch,id);
      json=p_archived?new Date(Date.now()+30*86400000).toISOString():null;menu.purge_at=json;
    }
    await route.fulfill({json,status,headers:{'access-control-allow-origin':'*'}});
  });
  const page=await ctx.newPage(),issues=[];
  page.on('pageerror',e=>issues.push(e.message));
  await page.goto(url+'/fixture-admin');
  const plus=page.getByRole('button',{name:'Новое QR-меню',exact:true});
  const starter=page.getByRole('article',{name:'Стартовое меню'});
  await starter.getByText('4 категории · 8 позиций').waitFor();
  assert.doesNotMatch(await starter.textContent(),/BC5|Barista/i);
  assert.equal(await page.locator('.qr-branch-grid').getByText('BC1',{exact:true}).count(),0);
  const bc5=page.locator('.qr-branch-card').filter({has:page.getByText('BC5',{exact:true})});
  await starter.getByText('Основной шаблон',{exact:true}).waitFor();
  await starter.getByText('Создать меню',{exact:true}).waitFor();
  for(const width of [1630,390]) {
    await page.setViewportSize({width,height:900});
    const [templateBox,branchBox,plusBox,qrBox,previewBox,manageBox]=await Promise.all([
      starter.boundingBox(),bc5.boundingBox(),plus.boundingBox(),bc5.getByRole('img',{name:'QR BC5'}).boundingBox(),
      starter.getByRole('button',{name:'Предпросмотр',exact:true}).boundingBox(),bc5.getByRole('button',{name:'Управлять',exact:true}).boundingBox()
    ]);
    for(const [a,b] of [[templateBox.width,branchBox.width],[templateBox.height,branchBox.height],[plusBox.width,qrBox.width],[plusBox.height,qrBox.height],[previewBox.y-templateBox.y,manageBox.y-branchBox.y]])assert.ok(Math.abs(a-b)<=1.1,`expected matching grid dimensions at ${width}: ${a} vs ${b}`);
  }
  await page.setViewportSize({width:1200,height:800});
  await bc5.getByRole('button',{name:/Переименовать:/}).click();
  await page.getByRole('dialog').getByRole('textbox',{name:'Название меню'}).fill('BC5 новое имя');
  await page.getByRole('dialog').getByRole('button',{name:'Сохранить',exact:true}).click();
  await bc5.getByText('BC5 новое имя',{exact:true}).waitFor();
  assert.equal(branchTitle,'BC5 новое имя');
  await plus.click();
  const dlg=page.getByRole('dialog'),name=dlg.getByRole('textbox',{name:'Название меню'});
  const controls=()=>dlg.locator('.qr-extra-controls').evaluate(e=>[...e.children].map(x=>x.getBoundingClientRect().toJSON()));
  const [field,create,cancel]=await controls();
  assert.equal(field.y,create.y);assert.equal(create.y,cancel.y);assert.equal(field.height,44);assert.equal(cancel.height,44);
  await name.fill('Тестовое меню');
  await dlg.getByRole('button',{name:'Новое QR-меню'}).click();
  await page.getByText('Есть неопубликованный черновик',{exact:true}).waitFor();
  const createdCard=page.locator('.qr-extra-card').filter({has:page.getByRole('heading',{name:'Тестовое меню',exact:true})});
  await createdCard.getByText('RU · AZ · EN',{exact:true}).waitFor();
  const tileCode=createdCard.getByRole('img',{name:'QR Тестовое меню',exact:true});
  await tileCode.waitFor();
  const qrUrl='https://app.rms.rest/?qr=menu&extra_menu='+id;
  const expectedPath=await page.evaluate(url=>{
    const {modules}=window.RmsQRCode.create(url,{errorCorrectionLevel:'M'});
    let d='';
    for(let y=0;y<modules.size;y++)for(let x=0;x<modules.size;x++)if(modules.get(y,x))d+=`M${x+4} ${y+4}h1v1h-1z`;
    return d;
  },qrUrl);
  assert.equal(await tileCode.locator('path').getAttribute('d'),expectedPath);
  const tileBounds=await tileCode.boundingBox();
  assert.ok(tileBounds.width>=60&&tileBounds.height>=60);
  if(process.env.QR_DECODER_PATH){
    const {default:decode}=await import(process.env.QR_DECODER_PATH);
    const pixels=await tileCode.evaluate(async svg=>{
      const src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
      try{
        const img=new Image();img.src=src;await img.decode();
        const canvas=document.createElement('canvas');canvas.width=canvas.height=240;
        canvas.getContext('2d').drawImage(img,0,0,240,240);
        return Array.from(canvas.getContext('2d').getImageData(0,0,240,240).data);
      }finally{URL.revokeObjectURL(src);}
    });
    assert.equal(decode(new Uint8ClampedArray(pixels),240,240)?.data,qrUrl);
  }

  assert.equal(await page.getByText('Загрузка меню…',{exact:true}).count(),0);
  const preview=page.locator('[data-qr-extra-preview]');
  await preview.locator('.qr-winter-brand').getByText('Тестовое меню',{exact:true}).waitFor();
  assert.equal(await preview.getAttribute('data-bc5-menu'),'true');
  assert.equal(await preview.locator('.qr-bc5-winter .qr-winter-art').count(),1);
  assert.equal(await preview.locator('.product-card').count(),8);
  const oats=preview.locator('.product-card').filter({hasText:'Овсянка с фруктами'});
  await oats.locator('img').evaluate(img=>img.decode());
  assert.match(await oats.locator('img').getAttribute('src'),/starter-oatmeal/);
  assert.equal(await preview.getByRole('navigation',{name:'Разделы QR Menu',exact:true}).locator('button > svg').count(),4);
  await oats.locator('button.food-photo').click();
  const detail=preview.getByRole('dialog',{name:'Овсянка с фруктами'});
  await detail.locator('.review-price-pill').waitFor();
  await detail.locator('.review-price-plus').click();
  await detail.locator('button.modal-add-button').click();
  await detail.waitFor({state:'detached'});
  await preview.getByRole('button',{name:'Корзина · 2',exact:true}).click();
  assert.match(await preview.locator('.total-card').textContent(),/13[.,]00/);
  await preview.getByRole('button',{name:'Меню',exact:true}).click();
  await preview.getByRole('button',{name:'Горячие блюда',exact:true}).click();
  assert.equal(await preview.locator('.product-card').count(),2);
  const guest=await ctx.newPage();
  await guest.goto(url+'/fixture-menu?qr=menu&extra_menu='+id);
  await guest.getByText('Меню пока не опубликовано или недоступно.',{exact:true}).waitFor();
  menu.live=true;
  await guest.reload();
  await guest.locator('.qr-winter-brand').getByText('Тестовое меню',{exact:true}).waitFor();
  assert.equal(await guest.locator('main').getAttribute('data-bc5-menu'),'true');
  assert.equal(await guest.locator('.product-card').count(),8);
  assert.deepEqual([...new Set(guestRequests)],['rms_extra_qr_published']);
  await guest.close();
  assert.equal(await page.locator('.qr-branch-card').count(),5);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Переименовать: Тестовое меню'}).click();
  await name.fill('Переименовано');
  const [mf,ms,mc]=await controls();
  assert.equal(ms.y,mc.y);assert.ok(mf.y<ms.y);assert.equal(ms.width,mc.width);
  await dlg.getByRole('button',{name:'Сохранить',exact:true}).click();
  const card=page.locator('.qr-extra-card').filter({hasText:'Переименовано'});
  const del=card.getByRole('button',{name:'Удалить меню: Переименовано'});
  assert.equal(await del.locator('svg').getAttribute('width'),await card.getByRole('button',{name:'Переименовать: Переименовано'}).locator('svg').getAttribute('width'));
  assert.equal((await del.textContent()).trim(),'');
  await del.click();await dlg.getByRole('button',{name:'Отмена'}).click();assert.equal(archiveRequests,0);
  await del.click();await dlg.getByRole('button',{name:'Удалить',exact:true}).click();
  await card.getByText('Архив',{exact:true}).waitFor();
  assert.equal(await card.getByRole('img',{name:/^QR /}).count(),0);
  assert.equal(await card.getByText('RU · AZ · EN',{exact:true}).count(),0);

  assert.equal(await card.getByRole('link').count(),0);
  assert.equal(await card.getByRole('button',{name:'Управлять'}).count(),0);
  assert.equal(archiveRequests,1);
  const purge=card.getByRole('button',{name:'Удалить навсегда: Переименовано',exact:true});
  await purge.click();await dlg.getByRole('button',{name:'Отмена'}).click();
  assert.equal(permanentCalls,0);
  await card.getByRole('button',{name:'Восстановить'}).click();
  await del.waitFor();
  readFail=true;
  await card.getByRole('button',{name:'Управлять'}).click();
  await page.getByRole('button',{name:'Повторить загрузку'}).click();
  await page.getByText('Есть неопубликованный черновик',{exact:true}).waitFor();
  await del.click();await dlg.getByRole('button',{name:'Удалить',exact:true}).click();
  await purge.click();await dlg.getByRole('button',{name:'Удалить навсегда',exact:true}).click();
  await card.waitFor({state:'detached'});
  assert.equal(permanentCalls,1);
  assert.deepEqual(issues,[]);
  console.log('QR UI: shared BC5 header, dock, product details, cart, no cross-branch RPC, publication, archive and confirmed removal passed');
}finally{await browser.close();await server.close()}
