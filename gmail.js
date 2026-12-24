import { senderAddress, sourceMatch } from './source-config.js'
import { CSV_LIMIT } from './workspace-finance.js'

const gmailRoot = 'https://gmail.googleapis.com/gmail/v1/users/me'
const tokenUrl = 'https://oauth2.googleapis.com/token'

async function json(url, options) {
  const response = await fetch(url, { ...options, signal:AbortSignal.timeout(20_000) })
  if (!response.ok) {
    const error=new Error('Gmail 連線失敗（HTTP '+response.status+'）')
    error.status=response.status
    if (url===tokenUrl && options.body?.get('grant_type')==='refresh_token' && response.status===400) {
      const payload=await response.json().catch(()=>null)
      error.authorizationExpired=payload?.error==='invalid_grant'
    }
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

export async function revokeGmail(refresh) {
  const response=await fetch('https://oauth2.googleapis.com/revoke',{
    method:'POST',body:new URLSearchParams({ token:refresh }),signal:AbortSignal.timeout(20_000)
  })
  if (response.ok) return
  const payload=await response.json().catch(()=>null)
  if (response.status===400 && payload?.error==='invalid_token') return
  throw new Error('Google 授權撤銷失敗（HTTP '+response.status+'）')
}

function header(message, name) {
  return (message.payload?.headers || []).find(item => item.name.toLowerCase() === name)?.value || ''
}

function mimeParts(part) {
  if (!part) return []
  return part.filename || part.mimeType==='message/rfc822'?[part]:[part,...(part.parts || []).flatMap(mimeParts)]
}

function decodePart(part,bytes,allowBig5=false) {
  const charset=/\bcharset="?([\w.-]+)/i.exec(header({ payload:part },'content-type'))?.[1]
  if (charset) {
    try { return new TextDecoder(charset,{ fatal:true }).decode(bytes) }
    catch { /* Try the supported defaults when the MIME declaration is absent or incorrect. */ }
  }
  try { return new TextDecoder('utf-8',{ fatal:true }).decode(bytes) }
  catch {
    return allowBig5?new TextDecoder('big5',{ fatal:true }).decode(bytes):bytes.toString('utf8')
  }
}

async function partBytes(part,endpoint,getMessage,limit) {
  const { data,attachmentId,size }=part.body || {}
  if (Number(size)>limit) return null
  const encoded=data || (attachmentId && (await getMessage(endpoint+'/attachments/'+encodeURIComponent(attachmentId)))?.data)
  if (!encoded || encoded.length>Math.ceil(limit/3)*4) return null
  const bytes=Buffer.from(encoded,'base64url')
  return bytes.length<=limit?bytes:null
}

async function mailBody(parts,endpoint,getMessage) {
  const textParts=parts.filter(part=>!part.filename && !/^attachment\b/i.test(header({ payload:part },'content-disposition')))
  for (const type of ['text/plain','text/html']) {
    const texts=[]
    for (const part of textParts.filter(part=>part.mimeType===type)) {
      const bytes=await partBytes(part,endpoint,getMessage,1024*1024)
      if (bytes) texts.push(decodePart(part,bytes))
    }
    const body=texts.join('\n')
    if (body.trim()) return type==='text/html'?htmlText(body):body
  }
  return ''
}

async function readStatementAttachment(parts,endpoint,getMessage) {
  const files=parts.filter(part=>part.filename)
  const csv=files.filter(part=>/\.csv$/i.test(part.filename) || part.mimeType==='text/csv')
  if (!csv.length) return files.length?{ issue:'郵件沒有支援的 CSV 帳單明細附件' }:undefined
  if (csv.length>1) return { issue:'郵件包含多份 CSV，無法判定帳單明細' }
  const bytes=await partBytes(csv[0],endpoint,getMessage,CSV_LIMIT)
  if (!bytes?.length) return { issue:'CSV 附件無法讀取，或超過 256 KB' }
  try {
    return { text:decodePart(csv[0],bytes,true) }
  } catch {
    return { issue:'CSV 附件需為 UTF-8 或 Big5 編碼' }
  }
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
    const labels=Array.isArray(message.labelIds)?message.labelIds:[]
    if (source.gmailLabelId && !labels.includes(source.gmailLabelId)) return 'skip'
    if (matches) return matches(sender,subject,labels)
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
  if (source.gmailLabelId) {
    const label=await getMessage(gmailRoot+'/labels/'+encodeURIComponent(source.gmailLabelId))
    if (label?.id!==source.gmailLabelId) throw new Error('找不到設定的 Gmail 標籤，請確認部署設定')
  }
  let pageToken=''
  do {
    checkPage?.()
    const search=new URLSearchParams({ q:query,maxResults:'100' })
    if (source.gmailLabelId) search.set('labelIds',source.gmailLabelId)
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
      const parts=mimeParts(message.payload)
      const body=await mailBody(parts,endpoint,getMessage)
      const subject=header(message,'subject')
      const attachment=source.statementCsvSubjects?.some(phrase=>subject.includes(phrase))?
        await readStatementAttachment(parts,endpoint,getMessage):undefined
      const outcome=receive({ id:'gmail-'+hit.id,source:source.id,sender:senderAddress(header(message,'from')),
        subject,received:new Date(Number(message.internalDate)).toISOString(),body,...(attachment?{ attachment }:{}) })
      stats[outcome]++
    }
    pageToken=page.nextPageToken
  } while (pageToken)
}
