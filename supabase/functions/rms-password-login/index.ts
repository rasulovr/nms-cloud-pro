// Server-side proxy for normal email/password sign-in. Never log credentials
// or return account existence. The internal login endpoint writes to the same journal.
import { createClient } from 'npm:@supabase/supabase-js@2.45.0'

const origins = new Set(['https://app.rms.rest'])
const encoder = new TextEncoder()
const scopedClient = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
Deno.serve(async (request: Request) => {
  const origin = request.headers.get('origin')
  const headers = {
    'Access-Control-Allow-Origin': origin && origins.has(origin) ? origin : 'https://app.rms.rest',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
    'Vary': 'Origin',
  }
  const send = (status: number, data: object) => new Response(JSON.stringify(data), {status, headers})
  if (origin && !origins.has(origin)) return send(403, {code:'forbidden'})
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers})
  if (request.method !== 'POST') return send(405,{code:'method_not_allowed'})
  try {
    const buffer = await request.text()
    if (buffer.length > 4096) return send(413,{code:'request_too_large'})
    const body = JSON.parse(buffer)
    const email = typeof body?.login === 'string' ? body.login.trim().toLowerCase() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 || !password || password.length>256
        || /@(rms|nms)\.local\.az$|@rms\.internal$/i.test(email)) return send(400,{code:'invalid_input'})
    const url = Deno.env.get('SUPABASE_URL')!
    const adminKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    if (!url || !adminKey || !anonKey) return send(503,{code:'unavailable'})
    const admin = createClient(url,adminKey,scopedClient)
    const auth = createClient(url,anonKey,scopedClient)
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode('email:'+email)))
    const key = Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')
    const prior = await admin.from('rms_internal_auth_attempts').select('locked_until').eq('login_hash',key).maybeSingle()
    if (prior.error) return send(503,{code:'unavailable'})
    const seconds = Math.ceil((Date.parse(prior.data?.locked_until ?? '')-Date.now())/1000)
    if (seconds>0) return send(429,{code:'login_locked',retry_after_seconds:seconds})
    const result = await auth.auth.signInWithPassword({email,password})
    if (result.data.session && !result.error) {
      const success=await admin.rpc('rms_record_server_login_success',{p_key:key,p_actor:result.data.session.user.id})
      if (success.error) return send(503,{code:'unavailable'})
      return send(200,{session:result.data.session})
    }
    const err = result.error
    if (err?.code !== 'invalid_credentials' && !(err?.status === 400 && err?.message === 'Invalid login credentials')) {
      return send(err?.status===429?429:503,{code:err?.status===429?'provider_rate_limit':'unavailable'})
    }
    const failure = await admin.rpc('rms_record_server_login_failure',{p_key:key})
    if (failure.error) return send(503,{code:'unavailable'})
    return send(failure.data?.blocked?429:401,{...failure.data, code:failure.data?.blocked?'login_locked':'invalid_credentials'})
  } catch { return send(503,{code:'unavailable'}) }
})
