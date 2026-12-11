import { senderAddress, sourceMatch } from './source-config.js'

const gmailRoot = 'https://gmail.googleapis.com/gmail/v1/users/me'
const tokenUrl = 'https://oauth2.googleapis.com/token'

async function json(url, options) {
  const response = await fetch(url, { ...options, signal:AbortSignal.timeout(20_000) })
  if (!response.ok) {
    const error=new Error('Gmail 連線失敗（HTTP '+response.status+'）')
    error.status=response.status
    throw error
  }
  return response.json()
}

export function token(config, parameters) {
  return json(tokenUrl, { method:'POST', body:new URLSearchParams({ client_id:config.clientId, client_secret:config.clientSecret, ...parameters }) })
}

export function getProfile(access) {
  return json('https://openidconnect.googleapis.com/v1/userinfo', { headers:{ Authorization:'Bearer ' + access } })
}

function header(message, name) {
  return (message.payload?.headers || []).find(item => item.name.toLowerCase() === name)?.value || ''
}

function textParts(part, type) {
  if (!part || part.filename) return []
  if (part.mimeType === type && part.body?.data) return [Buffer.from(part.body.data,'base64url').toString('utf8')]
  return (part.parts || []).flatMap(child => textParts(child,type))
}

function htmlText(html) {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<br\s*\/?\s*>|<\/(?:p|div|tr|li)>/gi,'\n').replace(/<[^>]+>/g,'')
    .replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;|&#38;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
    .replace(/&#(x[\da-f]+|\d+);/gi, (entity, digits) => {
      const value = digits[0].toLowerCase() === 'x' ? parseInt(digits.slice(1),16) : Number(digits)
      return value <= 0x10ffff ? String.fromCodePoint(value) : entity
    })
}

export async function syncSource(source, access, receive, { window, stats, matches, checkCandidate, checkPage }) {
  const headers = { Authorization:'Bearer ' + access }
  const after=Math.floor(window.from/1000)-1
  const before=Math.ceil(window.until/1000)
  const query = 'after:' + after + ' before:' + before +
    ' {' + source.senders.map(sender => 'from:' + sender).join(' ') + '}'
  const metadata=new URLSearchParams([['format','metadata'],['metadataHeaders','From'],['metadataHeaders','Subject']])
  const seen=new Set()
  const within=message=>{
    const stamp=Number(message.internalDate)
    return Number.isFinite(stamp) && stamp>=window.from && stamp<window.until
  }
  const allowed=message=>{
    const sender=senderAddress(header(message,'from'))
    const subject=header(message,'subject')
    if (matches) return matches(sender,subject)
    const rule=sourceMatch(source,sender,subject)
    return rule.enabled && rule.sender && rule.subject?'match':'skip'
  }
  const accept=message=>{
    const match=within(message)?allowed(message):'skip'
    if (match==='match') return true
    stats.skipped++
    if (match==='conflict') stats.ambiguous++
    return false
  }
  const getMessage=async endpoint=>{
    try { return await json(endpoint,{ headers }) } catch (error) {
      if (error.status!==404 && error.status!==410) throw error
      return null
    }
  }
  let pageToken=''
  do {
    checkPage?.()
    const search=new URLSearchParams({ q:query,maxResults:'100' })
    if (pageToken) search.set('pageToken',pageToken)
    const page=await json(gmailRoot+'/messages?'+search,{ headers })
    for (const hit of page.messages || []) {
      if (seen.has(hit.id)) continue
      seen.add(hit.id)
      checkCandidate?.()
      const endpoint=gmailRoot+'/messages/'+encodeURIComponent(hit.id)
      const summary=await getMessage(endpoint+'?'+metadata)
      stats.read++
      if (!summary) { stats.skipped++; continue }
      if (!accept(summary)) continue
      const message=await getMessage(endpoint+'?format=full')
      if (!message) { stats.skipped++; continue }
      if (!accept(message)) continue
      const plain=textParts(message.payload,'text/plain').join('\n')
      const body=plain || htmlText(textParts(message.payload,'text/html').join('\n'))
      const outcome=receive({ id:'gmail-'+hit.id,source:source.id,sender:senderAddress(header(message,'from')),
        subject:header(message,'subject'),received:new Date(Number(message.internalDate)).toISOString(),body })
      stats[outcome]++
    }
    pageToken=page.nextPageToken
  } while (pageToken)
}
