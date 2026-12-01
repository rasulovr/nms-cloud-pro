import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const fixture=`<meta charset="utf-8"><meta name="viewport" content="width=device-width">
<div id="root"></div><script type="module">
import React from '/node_modules/.vite/deps/react.js';
import DOM from '/node_modules/.vite/deps/react-dom_client.js';
import DateField from '/src/RmsDateField.jsx';
import DateTime from '/src/RmsDateTimeWheel.jsx';
import {MonthYearField,PeriodOptionWheel,ReportMonthPeriod} from '/src/MonthYearPicker.jsx';
const h=React.createElement;
function App(){
 const [date,Q]=React.useState('2024-01-31'),[from,F]=React.useState('2026-11-01'),[to,T]=React.useState('2026-11-30');
 const [y,Y]=React.useState(2026),[m,M]=React.useState(11),[time,U]=React.useState('09:00'),[hired,H]=React.useState('2021-05-04');
 const [pc,C]=React.useState(''),[report,R]=React.useState('year:2025');
 const [form,S]=React.useState(0);
 const field=(label,value,fn,rest)=>h(DateField,{label,value,onChange:e=>fn(e.target.value),...rest});
 return h('form',{className:'rms-pro-shell',onSubmit:e=>{e.preventDefault();S(form+1)}},
   field('Дата операции',date,Q),field('Период с',from,F,{clearable:true}),field('Период по',to,T,{clearable:true}),
   field('Недоступно',date,Q,{disabled:true}),h(DateField,{label:'Дата приёма',defaultValue:hired,clearable:true,onBlur:e=>H(e.target.value)}),
   h(MonthYearField,{year:y,month:m,onYear:Y,onMonth:M,years:[2025,2026,2027]}),
   h(DateTime,{kind:'time',label:'Начало 1',value:time,onChange:U}),
   h(PeriodOptionWheel,{label:'Зарплатный месяц',value:pc,onChange:C,options:[{value:'2026-08-01',label:'2026-08'},{value:'2026-10-01',label:'2026-10'}]}),
   h(ReportMonthPeriod,{years:[2024,2025,2026],value:report,onChange:R}),h('output',{},[date,from,to,y,m,time,hired,pc,report,form].join('|')));
}
DOM.createRoot(document.getElementById('root')).render(h(App));
</script>`;
const server=await createServer({appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{include:['react','react-dom/client']},plugins:[{name:'rms-dates-fixture',configureServer(v){
 v.middlewares.use(async(req,res,next)=>{if(req.url!=='/fixture')return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await v.transformIndexHtml(req.url,fixture));});
}}]});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try {
 await server.listen();
 for (const viewport of [{width:390,height:844},{width:1100,height:760}]){
   const p=await browser.newPage({viewport,hasTouch:viewport.width<500});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/fixture');
   const b=name=>p.getByRole('button',{name});
   const output=async()=>p.locator('output').textContent();
   const choose=async(section,option)=>p.getByRole('listbox',{name:section,exact:true}).getByRole('option',{name:option,exact:true}).click();
   await b(/^Дата операции:/).click();
   const bounds=await p.getByRole('dialog').boundingBox();
   assert(bounds.x>=0&&bounds.x+bounds.width<=viewport.width&&bounds.y+bounds.height<=viewport.height);
   await choose('Месяц','февраль');
   assert.equal(await p.getByRole('listbox',{name:'День'}).getByRole('option',{name:'30',exact:true}).count(),0);
   await b('Готово').click();assert.match(await output(),/^2024-02-29/);
   await b(/^Дата операции:/).click();
   await choose('Год','2025');
   await b('Готово').click();assert.match(await output(),/^2025-02-28/);
   await b(/^Период по:/).click();await p.getByRole('listbox',{name:'День'}).press('ArrowUp');
   await p.keyboard.press('Escape');
   assert.match(await output(),/2026-11-01\|2026-11-30/);
   assert(await b(/^Период по:/).evaluate(e=>e===document.activeElement));
   await b(/^Период с:/).click();await b('Очистить').click();assert.match(await output(),/\|\|2026-11-30/);
   assert(await b(/^Недоступно:/).isDisabled());
   await b(/^Дата приёма:/).click();await choose('День','07');await b('Готово').click();
   assert.match(await output(),/\|2021-05-07\|/);
   await b('Месяц и год: ноябрь 2026').click();await choose('Месяц','январь');await choose('Год','2027');
   await b('Готово').click();assert.match(await output(),/\|2027\|1\|/);
   await b(/^Начало 1:/).click();await choose('Часы','13');await choose('Минуты','17');await b('Готово').click();
   assert.match(await output(),/\|13:17\|/);
   await b(/^Зарплатный месяц:/).click();assert.equal(await p.getByRole('dialog').getByRole('option').count(),2);
   await choose('Зарплатный месяц','2026-10');await b('Готово').click();
   await b('Год: 2025').click();await choose('Год','2024');await b('Готово').click();
   assert.match(await output(),/\|2026-10-01\|year:2024\|0$/);
   await p.getByRole('combobox',{name:'Период'}).selectOption('all');assert.match(await output(),/\|all\|0$/);
   assert.deepEqual(errors,[]);
   await p.close();
 }
 console.log('Date wheels: desktop and mobile, leap dates, monthly filters, optional reset, keyboard, payroll, and unchanged QR time passed.');
} finally {await browser.close();await server.close();}
