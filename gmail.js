const gmailRoot = 'https://gmail.googleapis.com/gmail/v1/users/me'
const tokenUrl = 'https://oauth2.googleapis.com/token'

async function json(url, options) {
  const response = await fetch(url, { ...options, signal:AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error('Gmail 連線失敗（HTTP ' + response.status + '）')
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

export async function syncSource(source, access, receive) {
  const headers = { Authorization:'Bearer ' + access }
  const after = Math.floor((source.lastSync ? new Date(source.lastSync).getTime() - 2*86400000 : Date.now() - 90*86400000)/1000)
  const query = 'after:' + after + ' {' + source.senders.map(sender => 'from:' + sender).join(' ') + '} {' + source.subjects.map(subject => 'subject:"' + subject.replace(/["\\]/g,'') + '"').join(' ') + '}'
  let pageToken = ''
  do {
    const search = new URLSearchParams({ q:query, maxResults:'100' })
    if (pageToken) search.set('pageToken',pageToken)
    const page = await json(gmailRoot + '/messages?' + search,{ headers })
    for (const hit of page.messages || []) {
      const message = await json(gmailRoot + '/messages/' + encodeURIComponent(hit.id) + '?format=full',{ headers })
      const from = header(message,'from')
      const sender = (/<([^<>]+)>\s*$/.exec(from)?.[1] || from).trim().toLowerCase()
      const subject = header(message,'subject')
      if (!source.senders.includes(sender) || !source.subjects.some(phrase => subject.includes(phrase))) continue
      const plain = textParts(message.payload,'text/plain').join('\n')
      const body = plain || htmlText(textParts(message.payload,'text/html').join('\n'))
      receive({ id:'gmail-' + hit.id, source:source.id, subject, received:new Date(Number(message.internalDate)).toISOString(), body })
    }
    pageToken = page.nextPageToken
  } while (pageToken)
}
