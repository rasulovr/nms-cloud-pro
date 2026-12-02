import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';
const fixture=`<meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="root"></div><script type="module">
import React from '/node_modules/.vite/deps/react.js';
import ReactDOM from '/node_modules/.vite/deps/react-dom_client.js';
import Header,{RmsBackupOverview} from '/src/RmsHeaderActions.jsx';
import {recordBrowserLoginFailure} from '/src/rmsLoginNoticeHistory.mjs';
const q=new URLSearchParams(location.search);
if(q.has('local-failures')){
  localStorage.clear();
  await recordBrowserLoginFailure('fixture@example.test',Date.now()-2000);
  await recordBrowserLoginFailure('fixture@example.test',Date.now()-1000);
  await recordBrowserLoginFailure('different@example.test',Date.now()-1000);
}
const today=new Date('2026-12-02T00:00Z');
const load=async()=>q.has('fail')?{error:true}:{data:{
  monitoring_since:new Date(+today-Number(q.get('days')||1)*86400000).toISOString(),
  checked_at:today.toISOString(),last_backup_at:q.has('verified')?new Date(+today-Number(q.get('age')||0)*86400000).toISOString():null,
  internal_attempts:q.has('journal')?5:0,internal_locks:Number(q.get('locks')||0),access_changes:0,
  security_server_history:q.has('journal'),security_failures_15m:q.has('routine')?1:5,
  last_failed_at:q.has('journal')?new Date(+today-Number(q.get('minute')||1)*60000).toISOString():null,
  security_events:[{kind:'login_success',at:today.toISOString(),actor:'fixture'}],
  business_changes:[{action:'update',area:'daily_expenses',at:today.toISOString(),actor:'fixture'}]
}};
const R=React.createElement,admin=!q.has('staff');
const App=()=>{const [backup,showBackup]=React.useState(false);return R('div',{className:'rms-pro-shell'},R(Header,{
  isAdmin:admin,accountId:q.get('account')||'admin-fixture',loginIdentifier:'fixture@example.test',lang:q.get('lang')||'ru',loadSystemStatus:admin?load:undefined,toastEvent:'fixture',
  onBackup:()=>showBackup(true)
}),backup&&R(RmsBackupOverview,{load,lang:'ru'}))};
ReactDOM.createRoot(document.getElementById('root')).render(R(App));</script>`;
const server=await createServer({appType:'custom',define:{__RMS_DEPLOYED_VERSION__:JSON.stringify('47befbe6')},server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{include:['react','react-dom/client']},plugins:[{name:'notice-fixture',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{
    if(!req.url.startsWith('/notice-fixture'))return next();
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(await vite.transformIndexHtml(req.url,fixture));
  });
}}]});
await server.listen();
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url=`http://127.0.0.1:${server.httpServer.address().port}/notice-fixture`;
  for(const [width,query,label] of [[1240,'','За 1 день наблюдения полная резервная копия не подтверждена.'],[390,'?days=4','За 4 дня наблюдения полная резервная копия не подтверждена.'],[390,'?days=8&locks=2','За 8 дней наблюдения полная резервная копия не подтверждена.'],[390,'?verified','Резервная копия создана за последние сутки.'],[390,'?verified&age=11','Резервная копия не создавалась 11 дней.']]){
    await page.setViewportSize({width,height:800});
    await page.goto(url+query);
    await page.getByRole('button',{name:'Уведомления'}).click();
    const disclosure=page.locator('summary').filter({hasText:label});
    await disclosure.waitFor();
    assert.deepEqual(await disclosure.evaluate(el=>{
      const row=getComputedStyle(el.closest('li'));
      const body=getComputedStyle(el.nextElementSibling);
      return [row.backgroundColor,row.borderInlineStartWidth,row.borderBottomWidth,body.borderTopWidth];
    }),['rgba(0, 0, 0, 0)','0px','0px','0px']);
    if(query.includes('locks'))assert.equal(await page.locator('summary').filter({hasText:'Есть блокировки входа'}).count(),1);
    assert.equal(await page.getByRole('button',{name:'Открыть настройки'}).isVisible(),false);
    const system = page.locator('.rms-ha-system');
    assert.equal(await system.locator('.rms-ha-notice[open]').count(),1);
    await disclosure.focus();await disclosure.press('Enter');
    assert.equal(await page.getByRole('button',{name:'Открыть настройки'}).isVisible(),true);
    assert.ok(await system.locator('details[open]').count()>0);
    assert.equal(await page.getByText('Операции в этой сессии').count(),0);
    await page.getByRole('button',{name:'Открыть настройки'}).click();
    await page.getByRole('heading',{name:'Автоматический бэкап'}).waitFor();
    await page.getByText(query.includes('verified')?'Последняя подтверждённая копия:':'Пока нет подтверждённой полной резервной копии.',{exact:!query.includes('verified')}).waitFor();
  }
  await page.goto(url+'?local-failures&fail');
  await page.getByRole('button',{name:'Уведомления'}).click();
  const failed=page.locator('.rms-ha-notice > summary').filter({hasText:'Безопасность'});
  await failed.waitFor();
  assert.equal(await failed.locator('span').textContent(),'Неудачные входы: 2');
  await failed.click();
  await page.getByText(/В этом браузере за последние 24 часа/).waitFor();
  await page.goto(url+'?journal');
  await page.getByRole('button',{name:'Уведомления'}).click();
  const alert=page.locator('.rms-ha-notice > summary').filter({hasText:'Серия неудачных входов'});
  await alert.waitFor();
  assert.equal(await page.locator('.rms-ha-system-list > li').first().locator('summary').first().locator('b').textContent(),'Безопасность');
  assert.equal(await alert.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(163, 32, 51)');
  assert.equal(await page.getByText('Журнал безопасности',{exact:true}).isVisible(),false);
  assert.equal(await page.getByText('Журнал изменений',{exact:true}).isVisible(),false);
  await alert.click();
  await page.waitForFunction(()=>!document.querySelector('[data-security-unread]'));
  assert.equal(await alert.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  await page.locator('summary').filter({hasText:'Журнал безопасности'}).click();
  await page.getByText(/Вход выполнен/).waitFor();
  await page.locator('summary').filter({hasText:'Журнал изменений'}).click();
  await page.getByText(/Изменение: Расходы/).waitFor();
  await page.reload();
  await page.getByRole('button',{name:'Уведомления'}).click();
  await alert.waitFor();
  assert.equal(await page.locator('[data-security-unread]').count(),0);
  await page.goto(url+'?journal&routine&minute=0');
  await page.getByRole('button',{name:'Уведомления'}).click();
  await page.locator('[data-security-unread]').waitFor();
  assert.match(await page.locator('.rms-ha-system-list > li').first().textContent(),/резервная копия/);
  await page.goto(url+'?journal&account=other');
  await page.getByRole('button',{name:'Уведомления'}).click();
  await page.locator('[data-security-unread]').waitFor();
  await page.goto(url+'?staff');
  await page.getByRole('button',{name:'Уведомления'}).click();
  assert.equal(await page.getByText('Бэкап не подтверждён').count(),0);
  assert.equal(await page.getByText('Неудачные входы в этом браузере').count(),0);
  const long='Очень длинное сообщение о выполненной операции. '.repeat(5).trim();
  await page.evaluate(message=>window.dispatchEvent(new CustomEvent('fixture',{detail:{message,type:'error'}})),long);
  const entry=page.locator('summary').filter({hasText:long});
  const size=await entry.locator('b').evaluate(el=>({
    visible:el.getBoundingClientRect().height, full:el.scrollHeight,
    line:parseFloat(getComputedStyle(el).lineHeight)
  }));
  assert.ok(size.visible<=size.line*2+1&&size.full>size.visible,JSON.stringify(size));
  assert.equal(await entry.evaluate(el=>getComputedStyle(el.closest('li')).borderBottomWidth),'0px');
  assert.equal(await page.locator('.rms-ha-notice-body').isVisible(),false);
  await entry.click();
  assert.equal(await page.locator('.rms-ha-notice-body').isVisible(),true);
  assert.ok((await page.locator('.rms-ha-notice-body').textContent()).includes(long));
  await entry.click();
  assert.equal(await page.locator('.rms-ha-notice-body').isVisible(),false);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button',{name:'Уведомления'}).evaluate(el=>el===document.activeElement),true);
  await page.goto(url+'?lang=az&fail');
  await page.getByRole('button',{name:'Bildirişlər'}).click();
  await page.locator('details > summary').filter({hasText:'Sistem vəziyyəti əlçatan deyil'}).click();
  await page.getByRole('button',{name:'Yenidən yoxla'}).click();
  assert.deepEqual(errors,[]);
  console.log('Compact RMS notices: RU/AZ, keyboard, 390/1240 px, 3/7 days, admin overview, system expanded by default, session compact, full expanded text passed');
} finally {await browser?.close();await server.close()}
