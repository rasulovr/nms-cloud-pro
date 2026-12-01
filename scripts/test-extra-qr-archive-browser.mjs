import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
import {starterDocument} from './generate-bc5-qr-starter.mjs';
process.env.VITE_SUPABASE_URL='https://qr-archive-fixture.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY='anonymous-test-key';
const html=`<meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="root"></div><script type="module">
import React from '/node_modules/.vite/deps/react.js';
import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
import Admin from '/src/RMSQRMenuAdmin.jsx';
ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(Admin,{lang:'ru'}));</script>`;
const server=await createServer({appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{include:['react','react-dom/client']},plugins:[{name:'qr-archive-test',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{if(req.url!='/fixture-admin')return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await vite.transformIndexHtml(req.url,html));});
}}]});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const id='71f5519f-22bb-4503-a9ec-18ac88132211';
let menu=null,readFail=false,archiveRequests=0,branchTitle=null;
try {
  await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port;
  const ctx=await browser.newContext({viewport:{width:1200,height:800},locale:'ru-RU'});
  await ctx.route('https://**/*',r=>r.request().url().startsWith('https://qr-archive-fixture.supabase.co/')?r.fallback():r.abort());
  await ctx.route('https://qr-archive-fixture.supabase.co/**',async route=>{
    const endpoint=new URL(route.request().url()).pathname.split('/').at(-1);
    let json=[],status=200;
    if(endpoint==='rms_security_is_protected_admin')json=true;
    if(endpoint==='rms_extra_qr_list_v2')json=menu?[menu]:[];
    if(endpoint==='rms_extra_qr_create_from_bc5'){
      const body=route.request().postDataJSON();
      assert.equal(body.p_name,'Тестовое меню');
      assert.equal(menu,null);
      menu={id,name:body.p_name,item_count:14,live:false,purge_at:null};json=id;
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
  await page.getByRole('article',{name:'Стартовое меню'}).getByText('6 категорий · 14 позиций').waitFor();
  assert.equal(await page.locator('.qr-branch-grid').getByText('BC1',{exact:true}).count(),0);
  const bc5=page.locator('.qr-branch-card').filter({has:page.getByText('BC5',{exact:true})});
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
  assert.equal(await page.getByText('Загрузка меню…',{exact:true}).count(),0);
  assert.equal(await page.locator('.qr-branch-card').count(),5);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Переименовать: Тестовое меню'}).click();
  await name.fill('Переименовано');
  const [mf,ms,mc]=await controls();
  assert.equal(ms.y,mc.y);assert.ok(mf.y<ms.y);assert.equal(ms.width,mc.width);
  await dlg.getByRole('button',{name:'Сохранить',exact:true}).click();
  const card=page.locator('.qr-extra-card').filter({hasText:'Переименовано'});
  const del=card.getByRole('button',{name:'Удалить меню: Переименовано'});
  assert.equal(await del.locator('svg').getAttribute('width'),'22');
  assert.equal((await del.textContent()).trim(),'Удалить');
  await del.click();await dlg.getByRole('button',{name:'Отмена'}).click();assert.equal(archiveRequests,0);
  await del.click();await dlg.getByRole('button',{name:'Удалить',exact:true}).click();
  await card.getByText('Архив',{exact:true}).waitFor();
  assert.equal(await card.getByRole('link').count(),0);
  assert.equal(await card.getByRole('button',{name:'Управлять'}).count(),0);
  assert.equal(archiveRequests,1);
  await card.getByRole('button',{name:'Восстановить'}).click();
  await del.waitFor();
  readFail=true;
  await card.getByRole('button',{name:'Управлять'}).click();
  await page.getByRole('button',{name:'Повторить загрузку'}).click();
  await page.getByText('Есть неопубликованный черновик',{exact:true}).waitFor();
  assert.deepEqual(issues,[]);
  console.log('QR UI: desktop alignment, mobile labels, new-menu loading, rename, cancel, archive, restore and retry passed');
}finally{await browser.close();await server.close()}
