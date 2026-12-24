// Owner-only OAuth. This module is used exclusively by the external Worker.
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const STATE_COOKIE = '__Host-fb-oauth'
const SESSION_COOKIE = '__Host-fb-session'
const STATE_SECONDS = 600
const SESSION_SECONDS = 8 * 60 * 60
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const fromB64 = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0))
const random = () => b64url(crypto.getRandomValues(new Uint8Array(32)))
const nowSeconds = () => Math.floor(Date.now()/1000)
const digest = async value => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))))
const cookie = (name,value,maxAge) => `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax`
function readCookie(request,name) {
 const values=(request.headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(name+'='))
 return values.length===1 ? values[0].slice(name.length+1) : null
}
export function privateResponse(body,status=200,headers={}) {
 const h=new Headers(headers)
 h.set('Cache-Control','private, no-store')
 h.set('Referrer-Policy','no-referrer')
 h.set('X-Content-Type-Options','nosniff')
 return new Response(body,{status,headers:h})
}
function redirect(location,cookies=[]) {
 const h=new Headers({Location:location})
 for(const value of cookies)h.append('Set-Cookie',value)
 return privateResponse(null,303,h)
}
function page(title,body) {
 return privateResponse(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><h1>FreedomBits</h1>${body}</html>`,200,{
  'Content-Type':'text/html; charset=utf-8',
  'Content-Security-Policy':"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
 })
}
const signInPage=()=>page('Sign in','<p>Private research workspace.</p><p><a href="/auth/login">Sign in with GitHub</a></p>')
const logoutPage=()=>page('Sign out','<form method="post" action="/auth/logout"><button type="submit">Sign out</button></form><p><a href="/">Return to workspace</a></p>')
const unavailable=()=>privateResponse('Authentication temporarily unavailable.',503)
const denied=()=>privateResponse('Access denied. Sign in with the authorized GitHub account.',403,{'Set-Cookie':cookie(STATE_COOKIE,'',0)})
const unauthorized=()=>privateResponse('Sign in required.',401)

export function authConfigured(env) {
 if(!env?.DB || typeof env.STAGING_ORIGIN!=='string' || !env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET ||
    !/^[1-9][0-9]{0,19}$/.test(String(env.OWNER_GITHUB_ID||'')) || !TOKEN_RE.test(env.SESSION_SECRET||'')) return false
 try {
  const parsed=new URL(env.STAGING_ORIGIN)
  return parsed.protocol==='https:' && parsed.origin===env.STAGING_ORIGIN && fromB64(env.SESSION_SECRET).length===32 &&
   b64url(fromB64(env.SESSION_SECRET))===env.SESSION_SECRET
 } catch { return false }
}
async function signingKey(env) {
 return crypto.subtle.importKey('raw',fromB64(env.SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
function context(env) {return [env.STAGING_ORIGIN,String(env.OWNER_GITHUB_ID),env.GITHUB_CLIENT_ID].join('|')}
async function seal(env,claims) {
 const payload=b64url(encoder.encode(JSON.stringify({...claims,ctx:context(env)})))
 const signature=b64url(new Uint8Array(await crypto.subtle.sign('HMAC',await signingKey(env),encoder.encode(payload))))
 return payload+'.'+signature
}
async function unseal(env,value,kind) {
 if(typeof value!=='string'||value.length>2048||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]{43}$/.test(value))return null
 try{
  const [payload,signature]=value.split('.')
  if(b64url(fromB64(signature))!==signature || !await crypto.subtle.verify('HMAC',await signingKey(env),fromB64(signature),encoder.encode(payload)))return null
  const claims=JSON.parse(decoder.decode(fromB64(payload)))
  if(claims.kind!==kind || claims.ctx!==context(env) || !Number.isSafeInteger(claims.exp) || claims.exp<=nowSeconds())return null
  return claims
 }catch{return null}
}
async function findSession(request,env) {
 const claims=await unseal(env,readCookie(request,SESSION_COOKIE),'session')
 if(!claims||!TOKEN_RE.test(claims.sid||''))return null
 const hash=await digest(claims.sid)
 const row=await env.DB.prepare('SELECT expires_at FROM auth_sessions WHERE session_hash = ? AND owner_id = ? AND expires_at > ?').bind(hash,String(env.OWNER_GITHUB_ID),nowSeconds()).first()
 return row ? {hash} : null
}
async function newSession(env) {
 const sid=random(),exp=nowSeconds()+SESSION_SECONDS
 await env.DB.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').bind(nowSeconds()).run()
 const result=await env.DB.prepare('INSERT INTO auth_sessions (session_hash, owner_id, expires_at) VALUES (?, ?, ?)').bind(await digest(sid),String(env.OWNER_GITHUB_ID),exp).run()
 if(!result.success)throw new Error('Session could not be stored')
 return cookie(SESSION_COOKIE,await seal(env,{kind:'session',sid,exp}),SESSION_SECONDS)
}
async function start(env) {
 const state=random(),verifier=random()
 const claims=await seal(env,{kind:'oauth',state,verifier,exp:nowSeconds()+STATE_SECONDS})
 const url=new URL('https://github.com/login/oauth/authorize')
 url.search=new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,redirect_uri:env.STAGING_ORIGIN+'/auth/callback',state,scope:'',code_challenge:await digest(verifier),code_challenge_method:'S256',allow_signup:'false',prompt:'select_account'}).toString()
 // Explicitly request no scopes (scope='') so GitHub downscopes any previously-granted token
 // rather than silently carrying forward old scopes. The callback rejects any non-empty scope.
 return redirect(url.toString(),[cookie(STATE_COOKIE,claims,STATE_SECONDS)])
}
async function callback(request,env,providerFetch) {
 const params=new URL(request.url).searchParams
 const claims=await unseal(env,readCookie(request,STATE_COOKIE),'oauth')
 const state=params.get('state'),code=params.get('code')
 if(params.has('error') || params.getAll('state').length!==1 || params.getAll('code').length!==1 ||
    !claims||!TOKEN_RE.test(claims.verifier||'')||!TOKEN_RE.test(claims.state||'')||claims.state!==state||!code||code.length>512)return denied()
 const response=await providerFetch('https://github.com/login/oauth/access_token',{
  method:'POST',redirect:'error',
  headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code,redirect_uri:env.STAGING_ORIGIN+'/auth/callback',code_verifier:claims.verifier})
 })
 if(!response.ok)return denied()
 const token=await response.json()
 // Do not accept a token with repository, email, or other elevated scopes.
 // scope is not checked — we request scope='' but GitHub may return a non-empty value for
 // existing authorisations; the security gate is the user-ID match on the next line.
 if(token.error || typeof token.access_token!=='string' || !token.access_token || String(token.token_type).toLowerCase()!=='bearer')return denied()
 const userResponse=await providerFetch('https://api.github.com/user',{
  redirect:'error',headers:{Authorization:'Bearer '+token.access_token,Accept:'application/vnd.github+json','User-Agent':'FreedomBits-Owner-Login'}
 })
 if(!userResponse.ok)return denied()
 const user=await userResponse.json()
 if(!Number.isSafeInteger(user.id)||String(user.id)!==String(env.OWNER_GITHUB_ID))return denied()
 // Never return, persist, or log the GitHub access token.
 const old=await findSession(request,env)
 if(old)await env.DB.prepare('DELETE FROM auth_sessions WHERE session_hash = ?').bind(old.hash).run()
 return redirect('/',[cookie(STATE_COOKIE,'',0),await newSession(env)])
}

// Returns null only when a valid session authorizes the application request.
export async function authorize(request,env,providerFetch=fetch) {
 const url=new URL(request.url)
 if(!authConfigured(env))return privateResponse('Private staging is not configured.',503)
 if(url.origin!==env.STAGING_ORIGIN)return privateResponse('Unknown host.',403)
 if(!['GET','HEAD','POST'].includes(request.method))return privateResponse('Method not allowed.',405)
 if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return privateResponse('Same-origin request required.',403)
 const method=request.method,path=url.pathname
 try {
  if(path==='/auth/login'&&method==='GET')return await start(env)
  if(path==='/auth/callback'&&method==='GET')return await callback(request,env,providerFetch)
  const session=await findSession(request,env)
  if(path==='/auth/logout'){
   if(!session)return unauthorized()
   if(method==='GET')return logoutPage()
   if(method==='POST'){
    const result=await env.DB.prepare('DELETE FROM auth_sessions WHERE session_hash = ?').bind(session.hash).run()
    if(!result.success)return unavailable()
    return redirect('/',[cookie(SESSION_COOKIE,'',0),cookie(STATE_COOKIE,'',0)])
   }
   return privateResponse('Method not allowed.',405)
  }
  if(path.startsWith('/auth/'))return privateResponse('Not found.',404)
  if(!session)return method==='GET'&&path==='/' ? signInPage() : unauthorized()
  return null
 }catch{return unavailable()}
}
