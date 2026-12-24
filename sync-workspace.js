import { isDeepStrictEqual } from 'node:util'
import { requireInput, validParsed } from './finance.js'
import { localDate, putMessage } from './ledger.js'
import { coverageKinds, sourceMatch, validSourceSettings } from './source-config.js'
import { validDay } from './wealth.js'
import { withStatementDetails } from './statement-csv.js'
import { mappedNotificationParser } from './notification-format.js'

const text=value=>typeof value==='string'?value.trim():''
const phrases=(value,separator)=>typeof value==='string'?[...new Set(value.split(separator).map(text).filter(Boolean))]:[]
const epoch=day=>Date.parse(day+'T00:00:00+08:00')
const dayMs=86400000

export function sourceInput(input,previous) {
  const settings={
    senders:[...new Set(phrases(input.senders,/[\s,，;；]+/u).map(value=>value.toLowerCase()))],
    subjects:phrases(input.subjects,/\r?\n/u),
    coverageTypes:input.coverageTypes,
    coverage:text(input.coverage),
    enabled:input.enabled
  }
  let notificationFormat=previous?.notificationFormat
  if (Object.hasOwn(input,'notificationFormat')) {
    requireInput(typeof input.notificationFormat==='string' && Buffer.byteLength(input.notificationFormat)<=8192,'請輸入 8 KB 以內的通知版型 JSON')
    notificationFormat=undefined
    if (input.notificationFormat.trim()) {
      try { notificationFormat=JSON.parse(input.notificationFormat) }
      catch { requireInput(false,'通知版型的 JSON 格式無效') }
      try { mappedNotificationParser(notificationFormat) }
      catch (error) { requireInput(false,error.message) }
    }
  }
  if (notificationFormat!==undefined) settings.notificationFormat=notificationFormat
  requireInput(validSourceSettings(settings),'請填寫有效寄件地址、每行一個主旨片語及涵蓋範圍')
  return settings
}

export function sourceDefaults(source) {
  return {
    ...source, coverage:source.coverage || '', enabled:source.enabled!==false,
    coverageTypes:source.coverageTypes || (source.type==='bank'?coverageKinds:['expense','refund','transfer'])
  }
}

export function syncInterval(source,start,replay) {
  if (replay) return { from:epoch(replay.from),until:epoch(replay.to)+dayMs,fromDay:replay.from,toDay:replay.to }
  const from=(Date.parse(source.lastSync) || start)-(source.lastSync?2:90)*dayMs
  return { from,until:start+1,fromDay:localDate(new Date(from)),toDay:localDate(new Date(start)) }
}

export function replayInput(input,sources,today) {
  const { source,from,to }=input
  const chosen=sources.filter(item=>item.enabled && (!source || item.id===source))
  requireInput(typeof source==='string' && chosen.length,'請選擇已啟用的來源')
  requireInput(validDay(from) && validDay(to) && from<=to && to<=today,'請確認起訖日期，迄日不可在未來')
  return { source,from,to }
}

function parseRecord(message,parser,today) {
  const { id,source,subject,received,body,sender,attachment,statementUpload }=message
  const metadata={ id,source,subject,received,body,...(sender?{ sender }:{}),...(attachment?{ attachment }:{}),
    ...(statementUpload?{ statementUpload }:{}) }
  return putMessage({ messages:{} },metadata,(body,record)=>{
    let parsed=withStatementDetails(parser(body,record),attachment,today)
    if (parsed?.bill && statementUpload && ['period','card','currency'].every(key=>statementUpload[key]===parsed.bill[key])) {
      parsed=withStatementDetails(parsed,statementUpload,today,'upload')
    }
    if (!validParsed(parsed) || (!parsed.bill && !parsed.transactions.length)) throw new Error('解析結果缺少必要交易或帳單欄位')
    return parsed
  })
}

export function samplePreview(source,input,parser,now=new Date()) {
  const { body }=input
  requireInput(typeof body==='string' && body.trim() && Buffer.byteLength(body)<=64*1024,'請貼上 64 KB 內的通知純文字')
  const sender=text(input.sender),subject=text(input.subject)
  requireInput(sender.length<=350 && subject.length<=250,'寄件者或主旨超出長度')
  const matches=sourceMatch(source,sender,subject)
  const rule={ enabled:matches.enabled,sender:sender?matches.sender:null,subject:subject?matches.subject:null }
  const parsed=parseRecord({ id:'sample-preview',source:source.id,subject,sender,body,received:now.toISOString() },parser,localDate(now))
  if (parsed.status==='error') return { rule, error:parsed.error || '通知格式無法解析' }
  return { rule, parsed:parsed.parsed }
}

function assignStatementIds(record,previous) {
  if (!record.parsed.bill?.detailSource && previous?.nextStatementId===undefined) return
  const previousRows=previous?.parsed?.transactions || []
  const key=row=>JSON.stringify(row.reference?[row.kind,row.currency,row.card,row.reference]:
    [row.kind,row.currency,row.card,row.day,row.title,row.amount])
  const available=Map.groupBy(previousRows.map((row,index)=>({ row,id:row.lineId ?? index })),item=>key(item.row))
  let next=previous?.nextStatementId ?? previousRows.length
  record.parsed.transactions=record.parsed.transactions.map(row=>{
    const match=available.get(key(row))?.shift()
    return { ...row,lineId:match?match.id:next++ }
  })
  record.nextStatementId=next
}

export function planIngest(state,message,parser,now=new Date()) {
  const previous=state.messages[message.id]
  const uploaded=message.statementUpload===undefined && previous?.source===message.source?previous.statementUpload:message.statementUpload
  const record=parseRecord({ ...message,statementUpload:uploaded },parser,localDate(now))
  if (record.status==='error') {
    const reason=record.error || '通知格式無法解析'
    const limited=String(reason).slice(0,300)
    if (previous?.status==='ok' && previous.source===record.source) {
      const { error,...fields }=record
      return { outcome:'failed',record:{ ...fields,status:'ok',parsed:previous.parsed,retryError:limited,retryAt:now.toISOString(),
        ...(previous.nextStatementId!==undefined?{ nextStatementId:previous.nextStatementId }:{}) } }
    }
    return { outcome:'failed',record:{ ...record,error:limited } }
  }
  const bill=record.parsed.bill
  const earlier=previous?.parsed?.bill
  if (uploaded!==null && bill?.detailIssue && earlier?.coverage==='details' && previous.source===record.source &&
    ['period','card','currency'].every(key=>bill[key]===earlier[key])) {
    record.parsed={ transactions:previous.parsed.transactions,
      bill:{ ...bill,coverage:'details',count:earlier.count,detailSource:earlier.detailSource,detailOrigin:earlier.detailOrigin } }
  }
  assignStatementIds(record,previous)
  const unchanged=previous && previous.status===record.status && !previous.retryError &&
    previous.source===record.source && previous.subject===record.subject && previous.received===record.received &&
    previous.body===record.body && isDeepStrictEqual(previous.attachment,record.attachment) &&
    isDeepStrictEqual(previous.statementUpload,record.statementUpload) && isDeepStrictEqual(previous.parsed,record.parsed)
  return { outcome:unchanged?'unchanged':previous?'updated':'added',record }
}

export function ingestMessage(state,message,parser,now=new Date(),stats) {
  const { outcome,record }=planIngest(state,message,parser,now)
  state.messages[record.id]=record
  if (stats && record.parsed?.bill?.detailIssue) stats.detailIssues++
  return outcome
}

export function mailIssue(record) {
  if (record.status==='error') return record.error || '通知格式無法解析'
  return record.retryError || record.parsed?.bill?.detailIssue
}

export function planLocalRetry(state,ids,parserFor,now=new Date()) {
  requireInput(Array.isArray(ids) && ids.length>0 && ids.length<=100 &&
    ids.every(id=>typeof id==='string' && id.length<=128) && new Set(ids).size===ids.length,'每次請選擇 1 到 100 封不同的通知')
  const candidates=[...ids].sort().map(id=>Object.hasOwn(state.messages,id)?state.messages[id]:undefined)
  const sources=new Set(state.sources.map(source=>source.id))
  requireInput(candidates.every(item=>item && sources.has(item.source) && mailIssue(item)),'待處理通知已變更，請重新選擇')
  const changes=[]
  const rows=[]
  for (const before of candidates) {
    const { record }=planIngest(state,before,parserFor(before.source),now)
    const { id,source,subject,received,parsed,retryError }=record
    const error=mailIssue(record)
    const retained=Boolean(retryError || (error && parsed?.bill?.coverage==='details'))
    rows.push({ id,source,subject,received,error,retained,transactions:parsed?.transactions.length || 0,
      ...(parsed?.bill?{ bill:{ period:parsed.bill.period,amount:parsed.bill.amount,currency:parsed.bill.currency,due:parsed.bill.due } }:{}) })
    changes.push({ before,record:{ ...record,retryAt:now.toISOString() } })
  }
  return { rows,changes }
}

export const sourceStats = (source,window) => ({
  source:source.id,from:window.fromDay,to:window.toDay,read:0,added:0,updated:0,unchanged:0,skipped:0,ambiguous:0,failed:0,detailIssues:0,state:'waiting'
})
