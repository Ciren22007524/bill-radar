import { createServer } from 'node:http'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ledger, localDate, putMessage } from './ledger.js'
import { demoSources, seedDemo } from './demo.js'
import { getProfile, syncSource, token } from './gmail.js'

const env = process.env
const real = env.BILL_RADAR_MODE === 'gmail'
const config = { clientId:env.GOOGLE_CLIENT_ID, clientSecret:env.GOOGLE_CLIENT_SECRET, owner:env.BILL_RADAR_OWNER?.toLowerCase(), origin:env.BILL_RADAR_ORIGIN }
let configured = demoSources
if (real) {
  if (Object.values(config).some(value => !value) || new URL(config.origin).origin !== config.origin) throw new Error('Set Google OAuth, owner and canonical app origin in the deployment environment.')
  if (!config.origin.startsWith('https://') && !/^http:\/\/localhost(?::\d+)?$/.test(config.origin)) throw new Error('Gmail mode requires an HTTPS origin.')
  configured = JSON.parse(readFileSync(env.BILL_RADAR_SOURCES || './sources.json','utf8'))
  if (!Array.isArray(configured) || configured.length !== 2 || !['bank','wallet'].every(type => configured.filter(source => source.type === type).length === 1) || new Set(configured.map(source => source.id)).size !== 2 || configured.some(source => !/^[a-z0-9_-]+$/i.test(source.id) || !source.name || !source.senders?.length || !source.subjects?.length || source.senders.some(sender => !/^[^\s{}"]+@[^\s{}"]+\.[^\s{}"]+$/.test(sender)))) throw new Error('Configure one bank and one wallet with unique source IDs, sender allowlists, and subject phrases.')
  configured.forEach(source => { source.senders = source.senders.map(sender => sender.toLowerCase()) })
}
const adapters = new Map()
if (real) {
  for (const source of configured.filter(item => item.parser)) {
    const { parse:adapter } = await import(pathToFileURL(resolve(source.parser)))
    if (typeof adapter !== 'function') throw new Error('A source parser must export a parse function.')
    adapters.set(source.id,adapter)
  }
}
const receive = message => putMessage(state,message,adapters.get(message.source))
const directory = resolve(env.BILL_RADAR_DATA_DIR || './data')
mkdirSync(directory,{ recursive:true, mode:0o700 })
const filename = resolve(directory,real ? 'gmail.json' : 'demo.json')
let state
try { state = JSON.parse(readFileSync(filename,'utf8')) }
catch (error) { if (error.code !== 'ENOENT') throw error }
state ||= { messages:{}, decisions:{}, classifications:{}, statementDecisions:{}, sources:[] }
state.sources = configured.map(source => ({ ...state.sources.find(item => item.id === source.id), ...source }))
const save = () => {
  writeFileSync(filename + '.tmp',JSON.stringify(state),{ mode:0o600 })
  renameSync(filename + '.tmp',filename)
}
if (!real && !Object.keys(state.messages).length) { seedDemo(state); save() }
if (real) save()
let pending
async function runSync() {
  if (pending) return pending
  pending = (async () => {
    const started = new Date().toISOString()
    if (real) {
      if (!state.refresh) throw new Error('請先連線 Gmail')
      let access
      try {
        access = (await token(config,{ grant_type:'refresh_token', refresh_token:state.refresh })).access_token
        if (!access) throw new Error('Gmail 授權失效')
      } catch (error) {
        for (const source of state.sources) { source.error = error.message; source.attempt = started }
        save()
        return
      }
      for (const source of state.sources) {
        source.attempt = started
        try {
          await syncSource(source,access,receive)
          source.lastSync = started
          delete source.error
        } catch (error) { source.error = error.message }
        save()
      }
    } else {
      seedDemo(state)
      save()
    }
  })()
  try { await pending } finally { pending = null }
}

const syncTimer = setInterval(() => {
  if (!real || state.refresh) runSync().catch(error => console.error('Background sync failed:',error.message))
}, Number(env.BILL_RADAR_SYNC_INTERVAL_MS || 600_000))
syncTimer.unref()
if (real && state.refresh) runSync().catch(error => console.error('Startup sync failed:',error.message))

const assets = new Set(['/', '/app.js', '/styles.css', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/sw.js'])
const mime = { '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.webmanifest':'application/manifest+json' }
const hash = value => createHash('sha256').update(value).digest()
const secure = config.origin?.startsWith('https:') ? '; Secure' : ''
const cookie = (name,value,seconds) => name + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + seconds + secure
const random = () => randomBytes(32).toString('base64url')
const oauth = new Map()
function equal(first, second) { return typeof first === 'string' && typeof second === 'string' && timingSafeEqual(hash(first),hash(second)) }
function redirect(response, target) { response.writeHead(303,{ Location:target }); response.end() }
function data(response, value, status = 200) { response.writeHead(status,{ 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store' }); response.end(JSON.stringify(value)) }

async function readInput(request) {
  let body = ''
  for await (const chunk of request) {
    body += chunk
    if (body.length > 8192) throw new Error('輸入資料過長')
  }
  try { return JSON.parse(body || '{}') } catch { throw new Error('輸入格式無效') }
}

function snapshot() {
  const view = ledger(state)
  return {
    ...view, demo:!real, connected:!real || Boolean(state.refresh), today:localDate(),
    sources:state.sources.map(({ id,name,initial,type,cardName,coverage,lastSync,error,attempt }) => ({
      id,name,initial,type,cardName,coverage,lastSync,error,attempt,
      failures:Object.values(state.messages).filter(entry => entry.source === id && entry.status === 'error').map(({ id,subject,error }) => ({ id,subject,error }))
    }))
  }
}

const server = createServer(async (request,response) => {
  response.setHeader('X-Content-Type-Options','nosniff')
  response.setHeader('Referrer-Policy','no-referrer')
  response.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'self'; form-action 'self'")
  const url = new URL(request.url,'http://local')
  const path = url.pathname
  const cookies = Object.fromEntries((request.headers.cookie || '').split(/;\s*/).filter(item => item.includes('=')).map(item => item.split('=',2)))
  const authorized = !real || (state.session?.expiry > Date.now() && cookies.br_session && equal(hash(cookies.br_session).toString('hex'),state.session.value))
  try {
    if (request.method === 'GET' && path === '/auth/google' && real) {
      for (const [key,entry] of oauth) if (entry.expiry < Date.now()) oauth.delete(key)
      const nonce = random()
      const verifier = random()
      oauth.set(nonce,{ verifier, expiry:Date.now()+600_000 })
      response.setHeader('Set-Cookie',cookie('br_oauth',nonce,600))
      const query = new URLSearchParams({
        client_id:config.clientId, redirect_uri:config.origin + '/auth/callback', response_type:'code',
        scope:'openid email https://www.googleapis.com/auth/gmail.readonly', state:nonce,
        access_type:'offline', prompt:'consent', login_hint:config.owner,
        code_challenge:hash(verifier).toString('base64url'), code_challenge_method:'S256'
      })
      return redirect(response,'https://accounts.google.com/o/oauth2/v2/auth?' + query)
    }
    if (request.method === 'GET' && path === '/auth/callback' && real) {
      const nonce = url.searchParams.get('state')
      const entry = oauth.get(nonce)
      if (!entry || entry.expiry < Date.now() || !equal(nonce,cookies.br_oauth) || !url.searchParams.has('code')) return redirect(response,'/?auth=failed')
      oauth.delete(nonce)
      try {
        const grant = await token(config,{ grant_type:'authorization_code', code:url.searchParams.get('code'), redirect_uri:config.origin + '/auth/callback', code_verifier:entry.verifier })
        const user = await getProfile(grant.access_token)
        if (!user.email_verified || user.email?.toLowerCase() !== config.owner || (state.owner && state.owner !== user.sub)) return redirect(response,'/?auth=owner')
        if (!grant.refresh_token && !state.refresh) return redirect(response,'/?auth=failed')
        const sid = random()
        state.owner = user.sub
        state.refresh = grant.refresh_token || state.refresh
        state.session = { value:hash(sid).toString('hex'), expiry:Date.now()+30*86400_000 }
        save()
        response.setHeader('Set-Cookie',[cookie('br_session',sid,30*86400),cookie('br_oauth','',0)])
        runSync().catch(error => console.error('Initial sync failed:',error.message))
        return redirect(response,'/')
      } catch (error) {
        console.error('OAuth failed:',error.message)
        return redirect(response,'/?auth=failed')
      }
    }
    if (path.startsWith('/api/')) {
      if (!authorized) return data(response,{ login:true },401)
      if (request.method === 'GET' && path === '/api/dashboard') return data(response,snapshot())
      if (request.method !== 'POST') return data(response,{ error:'找不到此功能' },404)
      if (request.headers['sec-fetch-site'] === 'cross-site' || (real && request.headers.origin !== config.origin) || !request.headers['content-type']?.startsWith('application/json')) return data(response,{ error:'要求無效' },403)
      const input = await readInput(request)
      if (path === '/api/sync') {
        await runSync()
      } else if (path === '/api/retry') {
        const record = state.messages[input.id]
        if (!record || record.status !== 'error') return data(response,{ error:'找不到待重試的通知' },404)
        receive(record)
        save()
      } else if (path === '/api/review') {
        const item = ledger(state).review.find(candidate => candidate.type === input.type && candidate.entry.id === input.id)
        if (!item) return data(response,{ error:'這筆資料已處理，請重新整理' },409)
        if (item.type === 'classification' && ['income','transfer'].includes(input.choice)) state.classifications[item.entry.id] = input.choice
        else if (item.type === 'statement' && (input.choice === 'add' || item.options.some(option => option.id === input.choice))) state.statementDecisions[item.entry.id] = input.choice
        else if (item.type === 'duplicate' && ['merge','separate'].includes(input.choice) && item.options.some(option => option.id === input.other)) state.decisions[[item.entry.id,input.other].sort().join('|')] = input.choice
        else return data(response,{ error:'核對選項無效' },400)
        save()
      } else if (path === '/api/logout' && real) {
        delete state.session
        save()
        response.setHeader('Set-Cookie',cookie('br_session','',0))
        return data(response,{ login:true })
      } else return data(response,{ error:'找不到此功能' },404)
      return data(response,snapshot())
    }
    if (request.method !== 'GET' && request.method !== 'HEAD' || !assets.has(path)) return data(response,{ error:'找不到頁面' },404)
    const file = path === '/' ? '/index.html' : path
    response.writeHead(200,{ 'Content-Type':(mime[extname(file)] || 'text/html') + (extname(file) === '.png' ? '' : '; charset=utf-8'), 'Cache-Control':'no-cache' })
    response.end(request.method === 'HEAD' ? undefined : readFileSync(new URL('./public' + file,import.meta.url)))
  } catch (error) {
    if (!response.headersSent) data(response,{ error:request.method === 'POST' ? '處理失敗，請稍後重試' : '暫時無法載入資料' },500)
    else response.end()
    console.error(error.message)
  }
})
server.listen(Number(env.PORT || 3000),'0.0.0.0',() => console.log('Bill Radar is running on port ' + server.address().port))
