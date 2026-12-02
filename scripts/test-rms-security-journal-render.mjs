import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
const header=readFileSync('src/RmsHeaderActions.jsx','utf8').replace('function SystemNotices(', 'export function SystemNotices(')
const test=await build({
  stdin:{contents:`
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {SystemNotices} from './src/RmsHeaderActions.jsx'
import assert from 'node:assert/strict'
const times = {checked_at:'2026-12-02T12:00:00Z', monitoring_since:'2026-12-01T12:00:00Z'};
const markup=renderToStaticMarkup(React.createElement(SystemNotices,{ lang:'ru',state:{data:{...times,internal_attempts:5, internal_locks:0,security_server_history:true,security_failures_15m:5,security_events:[{at:'2026-12-02T11:58:00Z',kind:'login_failure'},{at:'2026-12-02T11:59:00Z',kind:'login_success',actor:'Тестовый сотрудник'}],business_changes:[{at:'2026-12-02T11:57:00Z',action:'update',area:'daily_expenses'}]}}}));
for(const word of ['Безопасность','Серия неудачных входов','Неудачные входы за 24 часа','Журнал безопасности','Вход выполнен','Неверные данные входа','Журнал изменений','Расходы','Тестовый сотрудник']) assert.ok(markup.includes(word),word)
assert.match(markup,/Неудачные входы за 24 часа[^<]*5/)
console.log('Production notification component renders the security count, history, and existing change audit for administrator.')
`,resolveDir:process.cwd(),sourcefile:'fixture.jsx'},
  plugins:[{name:'expose fixture for render',setup(b){b.onLoad({filter:/RmsHeaderActions\.jsx$/},a=>({contents:header,loader:'jsx',resolveDir:a.path.slice(0,a.path.lastIndexOf('/'))}))}}],
  define:{__RMS_DEPLOYED_VERSION__:"''"},loader:{'.css':'empty'},bundle:true,write:false,platform:'node',format:'cjs',
})
const {createRequire}=await import('node:module')
const run=new Function('require','module','exports',test.outputFiles[0].text)
const mod={exports:{}}
run(createRequire(import.meta.url),mod,mod.exports)
