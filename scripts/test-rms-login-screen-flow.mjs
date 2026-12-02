import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import vm from 'node:vm'
const b=await build({entryPoints:['build/rms-secure-auth-transform.js'],write:false,bundle:true,platform:'node',format:'esm'})
const {rmsSecureAuthTransform}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))
const transformed=rmsSecureAuthTransform(readFileSync('src/main.generated.jsx','utf8'))
const login=transformed.slice(transformed.indexOf('async function signIn()'),transformed.indexOf('function handleLoginKeyDown'))
assert.match(login,/rms-password-login/)
assert.match(login,/rms-internal-auth/)
assert.doesNotMatch(login,/internalUser.password|signInWithPassword/)
function makeCase(name,body){
 let ui=[],requests=[],lastSession
 const error=body.code?{context:{json:async()=>body}}:null
 const c=vm.createContext({
   login:name,password:'only-a-local-fixture', pendingLogin:{current:false},
   setError:m=>ui.push(m),startGlobalProgress:()=>()=>{}, t:()=> 'Неверный логин или пароль',
   document:{querySelector:()=>null},normalizeInternalLogin:x=>x,
   rmsFormatLockTime:()=> '5:00',writeJsonStorage:()=>{},setInternalSessionStorage:()=>{},
   RMS_INTERNAL_USERS_KEY:'a',RMS_INTERNAL_PERMISSIONS_KEY:'b',
   rmsClearSharedLoginGuard:async()=>{},window:{dispatchEvent:()=>{}},Event,
   onSignedIn:s=>{lastSession=s}, lang:'ru',
   supabase:{functions:{invoke:async(route)=>{requests.push(route);return {data:error?null:body,error}}},
      auth:{setSession:async session=>({data:{session},error:null})}},
 })
 vm.runInContext(login,c)
 return {run:async()=>{await c.signIn();return {ui,requests,lastSession}}}
}
for(const [name,route] of [['fixture@example.test','rms-password-login'],['fixture','rms-internal-auth']]){
 for(const n of [4,3,2,1]){
   const result=await makeCase(name,{code:'invalid_credentials',attempts_remaining:n}).run()
   assert.deepEqual(result.requests,[route]);assert.match(result.ui.at(-1),new RegExp('Осталось попыток: '+n+'$'))
 }
 const locked=await makeCase(name,{code:'login_locked',retry_after_seconds:300}).run()
 assert.match(locked.ui.at(-1),/заблокирован/)
 const ok=await makeCase(name,{session:{access_token:'fixture-access',refresh_token:'fixture-refresh'},internal_user:{id:'fixture',login:'fixture'}}).run()
 assert.equal(ok.lastSession.access_token,'fixture-access')
}
console.log('Production-transformed RMS login form: both routes show 4 to 1, lock, and successful session in isolated fixture')
