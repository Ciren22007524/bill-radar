import { isDeepStrictEqual } from 'node:util'
import { createServer } from 'node:http'
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { categories, ledger, localDate, parse, sortedRules, transactionKinds, zones } from './ledger.js'
import { InputError, annualCsv, billCalendar, budgetInput, categoryRuleInput, createBackup, exportCsv, mergeBackup, monthlyReports, paymentStatuses, recurringSuggestions, recurringView, requireInput, subscriptionInput, transactionInput } from './finance.js'
import { seedDemo } from './demo.js'
import { getProfile, revokeGmail, syncSource, token } from './gmail.js'
import { configurePush, deviceInput } from './push.js'
import { csvMappingInput, describeCsv, financeAlerts, installmentInput, installmentsView, previewCsv } from './workspace-finance.js'

import { accountInput, accountView, assignmentFor, balanceCheckInput, cashflowView, closeView, entryAliases, goalInput, monthPattern } from './accounts.js'

import { changeAccountRule, changeAdvance, changeLabels, changeProject, changeRepayment, changeSplit, detachDetails } from './details-actions.js'
import { projectSummary } from './transaction-details.js'
import { addBatchRecord, applyBatch, undoBatch } from './transaction-workspace.js'

import { exchangeReport, holdingInput, holdingsView, isCurrency, netWorth, rateInput, validDay } from './wealth.js'
import { scheduleInput, scheduledCashflow } from './cash-schedules.js'

import { sourceMatch } from './source-config.js'
import { ingestMessage, mailIssue, planIngest, planLocalRetry, replayInput, samplePreview, sourceDefaults, sourceInput, sourceStats, syncInterval } from './sync-workspace.js'
import { localBackups, sourceCoverage } from './recovery.js'
import { replaceFile } from './replace-file.js'
import { addScan, scanCoverage } from './sync-coverage.js'
import { appendAudit, auditReason, transactionHistory } from './transaction-audit.js'

import { deploymentSettings } from './deployment.js'
import { mappedNotificationParser } from './notification-format.js'
import { canReadStatementPdf, extractStatementPdf, PDF_LIMIT, statementOcrLanguages } from './statement-pdf.js'

const env=process.env
const { mode,port,syncIntervalMs,directory,sources:configured,adapters,config }=await deploymentSettings(env)
const real=mode==='gmail'
const push=configurePush(env,real && config.origin.startsWith('https:'))
const statementPdfEnabled=canReadStatementPdf()
const ocrLanguages=statementPdfEnabled?statementOcrLanguages():null
mkdirSync(directory,{ recursive:true, mode:0o700 })
const filename = resolve(directory,real ? 'gmail.json' : 'demo.json')
let state
try { state = JSON.parse(readFileSync(filename,'utf8')) }
catch (error) { if (error.code !== 'ENOENT') throw error }
state ||= { messages:{}, decisions:{}, classifications:{}, statementDecisions:{}, sources:[] }
const mappedParsers=new WeakMap()
function parserFor(id,source=state.sources.find(item=>item.id===id)) {
  if (source?.parser) return adapters.get(id)
  if (!source?.notificationFormat) return parse
  const format=source.notificationFormat
  if (!mappedParsers.has(format)) mappedParsers.set(format,mappedNotificationParser(format))
  return mappedParsers.get(format)
}

function configuredSources(settings=state.sourceSettings) {
  return configured.map(source=>{
    const { lastSync,error,attempt,errorStreak,issueSince }=state.sources.find(item=>item.id===source.id) || {}
    return { lastSync,error,attempt,errorStreak,issueSince,...sourceDefaults(source),...settings?.[source.id] }
  })
}
state.sources=configuredSources()
const save = (record=state) => {
  writeFileSync(filename + '.tmp',JSON.stringify(record),{ mode:0o600 })
  replaceFile(filename + '.tmp',filename)
}
if (!real && state.demoRevision !== 3) { seedDemo(state); save() }
const recurringMonitorStarted=!state.recurringMonitorSince
state.recurringMonitorSince ||= localDate()
const interrupted=(state.syncRuns || []).filter(run=>run.status==='running')
for (const run of interrupted) {
  run.status='interrupted'
  run.finished=new Date().toISOString()
  for (const source of run.sources.filter(item=>['waiting','running'].includes(item.state))) source.state='interrupted'
}
if (real || interrupted.length || recurringMonitorStarted) save()

let pending
let gmailDisconnecting=false
function markSyncError(source,error,started) {
  source.error=String(error.message || '無法完成 Gmail 同步').slice(0,300)
  source.attempt=started
  source.errorStreak=(source.errorStreak || 0)+1
  source.issueSince ||= started
}

async function gmailAccess() {
  const refresh=state.refresh
  requireInput(refresh,'請先連線 Gmail')
  requireInput(!state.gmailReauthorize,'Gmail 授權已失效，請重新授權')
  try {
    const { access_token:access }=await token(config,{ grant_type:'refresh_token',refresh_token:refresh })
    requireInput(access,'Gmail 未提供存取權杖，請重試')
    return access
  } catch (error) {
    if (!error.authorizationExpired) throw error
    if (state.refresh===refresh) persist({ gmailReauthorize:true })
    throw new InputError('Gmail 授權已失效，請重新授權')
  }
}

function matchingSources(sources,sender,subject,labels) {
  return sources.filter(item=>{
    const match=sourceMatch(item,sender,subject)
    return match.enabled && match.sender && match.subject && (!item.gmailLabelId || !labels || labels.includes(item.gmailLabelId))
  })
}

function matchesSource(source,sender,subject,sources=state.sources,labels) {
  const matches=matchingSources(sources,sender,subject,labels)
  if (matches.length===1) return matches[0].id===source.id?'match':'skip'
  return matches.some(item=>item.id===source.id)?'conflict':'skip'
}

function runDemoSource(source,window,stats,collect,sources=state.sources,checkCandidate) {
  for (const record of Object.values(state.messages)) {
    if (record.source!==source.id || !record.id.startsWith('demo-')) continue
    const received=Date.parse(record.received)
    if (received<window.from || received>=window.until) continue
    checkCandidate?.()
    stats.read++
    const sender=record.sender || configured.find(item=>item.id===source.id)?.senders[0]
    const match=matchesSource(source,sender,record.subject,sources)
    if (match!=='match') {
      stats.skipped++
      if (match==='conflict') stats.ambiguous++
      continue
    }
    stats[collect({ ...record,sender })]++
  }
}

async function executeSync(run,targets,replay) {
  const revision=scanRevision()
  let access
  let connectionError
  if (real) {
    try {
      access=await gmailAccess()
    } catch (error) { connectionError=error }
  }
  for (const { source,stats,window } of targets) {
    const batch={ messages:{ ...state.messages } }
    const collect=message=>ingestMessage(batch,message,parserFor(message.source),new Date(),stats)
    let scans=state.scans
    stats.state='running'
    if (!replay) source.attempt=run.started
    try {
      if (connectionError) throw connectionError
      if (real) await syncSource(source,access,collect,{
        window,stats,matches:(sender,subject,labels)=>matchesSource(source,sender,subject,state.sources,labels)
      })
      else runDemoSource(source,window,stats,collect)
      scans=addScan(scans,source.id,revision,window)
      if (!replay) {
        source.lastSync=run.started
        delete source.error
        delete source.errorStreak
        delete source.issueSince
      }
      stats.state=stats.failed || stats.ambiguous || stats.detailIssues?'issues':'completed'
    } catch (error) {
      stats.state='error'
      stats.error=String(error.message || '無法完成同步').slice(0,300)
      if (!replay) markSyncError(source,error,run.started)
    }
    persist({ messages:batch.messages,scans },stats.added || stats.updated?(replay?'replay':'sync'):undefined)
  }
  run.status=run.sources.some(item=>item.state==='error' || item.state==='issues')?'issues':'completed'
  run.finished=new Date().toISOString()
  save()
  return run
}

function runSync(kind='scheduled',replay) {
  if (gmailDisconnecting) return Promise.resolve(null)
  if (pending) return pending
  const started=Date.now()
  const targets=state.sources.filter(source=>source.enabled && (!replay?.source || source.id===replay.source))
    .map(source=>{
      const window=syncInterval(source,started,replay)
      window.until=Math.min(window.until,started+1)
      if (!replay && real && state.gmailSyncSince && window.from<Date.parse(state.gmailSyncSince)) {
        window.from=Date.parse(state.gmailSyncSince)
        window.fromDay=localDate(new Date(window.from))
      }
      return { source,window,stats:sourceStats(source,window) }
    })
  if (!targets.length) return Promise.resolve(null)
  const run={ id:randomUUID(),kind,started:new Date(started).toISOString(),status:'running',sources:targets.map(target=>target.stats) }
  const previousRuns=state.syncRuns
  state.syncRuns=[run,...(state.syncRuns || [])].slice(0,40)
  try { save() }
  catch (error) {
    state.syncRuns=previousRuns
    return Promise.reject(error)
  }
  pending=Promise.resolve().then(()=>executeSync(run,targets,replay)).finally(()=>{ pending=null })
  return pending
}

const syncTimer=setInterval(()=>{
  if (!real || (state.refresh && !state.gmailReauthorize && state.autoSync!==false)) runSync().catch(error=>console.error('Background sync failed:',error.message))
},syncIntervalMs)
syncTimer.unref()
if (real && state.refresh && !state.gmailReauthorize && state.autoSync!==false) runSync('startup').catch(error=>console.error('Startup sync failed:',error.message))

const importRequestLimit = 2 * 1024 * 1024
const backupLimit = 32 * 1024 * 1024
const backups=localBackups(directory,mode)
function dailyBackup() {
  try {
    if (!real || state.refresh) backups.save(state,'daily')
  } catch (error) { console.error('Daily backup failed:',error.code || error.name) }
}
dailyBackup()
setInterval(dailyBackup,60_000).unref()
const assets = new Set(['/', '/app.js', '/reporting.js', '/styles.css', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/sw.js'])
const mime = { '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.webmanifest':'application/manifest+json' }
const hash = value => createHash('sha256').update(value).digest()
const gmailScope='https://www.googleapis.com/auth/gmail.readonly'
const gmailNeedsPreview=()=>real && Boolean(state.refresh) && state.autoSync===false && !state.gmailSyncSince
let trial
const trialLifetime=20*60_000
const scanRules=()=>state.sources.map(({ id,enabled,senders,subjects,statementCsvSubjects,gmailLabelId })=>
  ({ id,enabled,senders,subjects,statementCsvSubjects,gmailLabelId }))
const ruleSignature=()=>JSON.stringify([scanRules(),state.sources.map(source=>source.notificationFormat)])
const scanRevision=()=>hash(JSON.stringify(scanRules())).toString('hex')
function currentTrial() {
  if (trial?.expires<=Date.now()) trial=undefined
  return trial
}
setInterval(currentTrial,60_000).unref()

function trialView() {
  const job=currentTrial()
  if (!job) return null
  const { id,status,started,expires,sources,rows }=job
  return { id,status,started,expires,sources,rows:status==='running'?[]:rows }
}

function startTrial(input) {
  requireInput(!gmailDisconnecting,'正在解除 Gmail 連線')
  requireInput(currentTrial()?.status!=='running','已有 Gmail 試跑進行中')
  if (real) requireInput(state.refresh,'請先連線 Gmail')
  const replay=replayInput(input,state.sources,localDate())
  const started=new Date()
  const window=syncInterval(null,started.getTime(),replay)
  requireInput(window.until-window.from<=93*86400_000,'每次可試跑最多 93 天')
  window.until=Math.min(window.until,started.getTime()+1)
  const sources=state.sources.slice()
  const targets=sources.filter(source=>source.enabled && (!replay.source || source.id===replay.source))
  const parsers=new Map(targets.map(source=>[source.id,parserFor(source.id,source)]))
  const job={ id:randomUUID(),status:'running',started:started.toISOString(),expires:started.getTime()+trialLifetime,
    rules:ruleSignature(),window,sources:targets.map(source=>sourceStats(source,window)),rows:[],changes:new Map() }
  const baseline={ messages:{ ...state.messages } }
  trial=job
  void (async()=>{
    let access,connectionError,candidates=0,bytes=0
    if (real) {
      try {
        access=await gmailAccess()
      } catch (error) { connectionError=error }
    }
    const collect=message=>{
      bytes+=Buffer.byteLength(message.body)+Buffer.byteLength(message.attachment?.text || '')
      requireInput(bytes<=backupLimit,'通知內容超出試跑容量，請縮短日期範圍')
      const { outcome,record }=planIngest(baseline,message,parsers.get(message.source))
      const summary={ source:record.source,subject:record.subject,received:record.received,outcome }
      if (outcome==='failed') summary.error=record.retryError || record.error
      else {
        summary.transactions=record.parsed.transactions.map(({ title,day,amount,currency,kind })=>({ title,day,amount,currency,kind }))
        if (record.parsed.bill) {
          const { period,due,amount,currency,detailIssue }=record.parsed.bill
          summary.bill={ period,due,amount,currency,detailIssue }
          if (detailIssue) job.sources.find(item=>item.source===record.source).detailIssues++
        }
      }
      if (outcome!=='unchanged') job.changes.set(record.id,{ before:baseline.messages[record.id],record })
      job.rows.push(summary)
      return outcome
    }
    const checkCandidate=()=>{
      requireInput(Date.now()<job.expires,'試跑逾時，請縮短日期範圍')
      requireInput(++candidates<=1000,'候選通知超過 1,000 封，請縮短日期範圍')
    }
    for (const [index,source] of targets.entries()) {
      const stats=job.sources[index]
      stats.state='running'
      try {
        if (connectionError) throw connectionError
        if (real) await syncSource(source,access,collect,{
          window,stats,matches:(sender,subject,labels)=>matchesSource(source,sender,subject,sources,labels),checkCandidate,
          checkPage:()=>requireInput(Date.now()<job.expires,'試跑逾時，請縮短日期範圍')
        })
        else runDemoSource(source,window,stats,collect,sources,checkCandidate)
        stats.state=stats.failed || stats.ambiguous || stats.detailIssues?'issues':'completed'
      } catch (error) {
        stats.state='error'
        stats.error=String(error.message || '無法完成試跑').slice(0,300)
      }
    }
    const failed=job.sources.some(source=>source.state==='error')
    job.status=failed?'error':'ready'
    if (failed) job.changes.clear()
    job.expires=Date.now()+trialLifetime
  })()
  return trialView()
}

function confirmTrial(input) {
  requireInput(!gmailDisconnecting,'正在解除 Gmail 連線')
  const job=currentTrial()
  requireInput(job && job.id===input.id,'試跑已過期，請重新掃描')
  if (job.status==='confirmed') return
  requireInput(job.status==='ready' && input.confirm===true,'請完成並確認試跑結果')
  requireInput(!pending,'同步進行中，請稍後確認匯入')
  requireInput(job.rules===ruleSignature(),'來源規則已變更，請重新試跑')
  const messages={ ...state.messages }
  for (const [id,{ before,record }] of job.changes) {
    requireInput(isDeepStrictEqual(messages[id],before),'通知紀錄已變更，請重新試跑')
    messages[id]=record
  }
  const settings=gmailNeedsPreview()?{ gmailSyncSince:job.started,autoSync:input.autoSync===true }:{}
  const run={ id:job.id,kind:'trial',started:job.started,finished:new Date().toISOString(),status:'completed',sources:job.sources }
  if (run.sources.some(source=>source.state==='issues')) run.status='issues'
  let scans=state.scans
  for (const source of job.sources) scans=addScan(scans,source.source,scanRevision(),job.window)
  persist({ messages,scans,...settings,syncRuns:[run,...(state.syncRuns || [])].slice(0,40) },job.changes.size?'trial':undefined)
  job.status='confirmed'
  job.changes.clear()
}

async function disconnectGmail() {
  gmailDisconnecting=true
  try {
    if (state.refresh && !state.gmailReauthorize) await revokeGmail(state.refresh)
    persist({ refresh:undefined,autoSync:false,gmailReauthorize:false })
    trial=undefined
  } finally { gmailDisconnecting=false }
}

function restorePlan(input) {
  const backup=input.id===undefined?input.backup:JSON.parse(backups.read(input.id))
  const plan=mergeBackup(state,backup,mode)
  const baseline=createBackup(state,mode,new Date(0))
  return { ...plan,revision:hash(JSON.stringify([baseline,backup])).toString('hex') }
}

function openStatementForUpload(id) {
  const bill=ledger(state).bills.find(item=>item.mail===id)
  requireInput(bill && (bill.coverage==='total' || bill.detailSource==='upload'),'此帳單已包含郵件明細，請從來源重新同步')
  return bill
}

function planStatementUpload(input) {
  const bill=openStatementForUpload(input.id)
  requireInput(typeof input.csv==='string' && Buffer.byteLength(input.csv)<=256*1024,'請選擇 256 KB 內的 CSV')
  requireInput(input.origin===undefined || input.origin==='pdf','來源格式無效')
  const { period,card,currency }=bill
  const before=state.messages[bill.mail]
  const statementUpload={ text:input.csv,period,card,currency,...(input.origin?{ origin:input.origin }:{}) }
  const { record }=planIngest(state,{ ...before,statementUpload },parserFor(bill.source))
  requireInput(record.status==='ok' && record.parsed.bill?.detailSource==='upload' && !record.parsed.bill.detailIssue,
    record.parsed?.bill?.detailIssue || record.retryError || record.error || 'CSV 無法附加至此帳單')
  const messages={ ...state.messages,[bill.mail]:record }
  const next=ledger({ ...state,messages }).bills.find(item=>item.mail===bill.mail)
  const { net,difference,rows }=next.reconciliation
  const revision=hash(JSON.stringify([before,record.statementUpload,rows])).toString('hex')
  return { messages,preview:{ revision,net,difference,rows } }
}

const secure = config.origin?.startsWith('https:') ? '; Secure' : ''
const cookie = (name,value,seconds) => name + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + seconds + secure
const random = () => randomBytes(32).toString('base64url')
const oauth = new Map()
function equal(first, second) { return typeof first === 'string' && typeof second === 'string' && timingSafeEqual(hash(first),hash(second)) }
function redirect(response, target) { response.writeHead(303,{ Location:target }); response.end() }
function data(response, value, status = 200) { response.writeHead(status,{ 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store' }); response.end(JSON.stringify(value)) }

async function readInput(request,limit=8192) {
  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length <= limit) chunks.push(chunk)
  }
  requireInput(length <= limit,'輸入資料過長')
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
    return parsed
  } catch { throw new InputError('輸入格式無效') }
}

function download(response, filename, type, content) {
  response.writeHead(200, { 'Content-Type':type+'; charset=utf-8', 'Content-Disposition':'attachment; filename="'+filename+'"', 'Cache-Control':'no-store' })
  response.end(content)
}

function currentLedger(today) {
  const view = ledger(state)
  paymentStatuses(view.bills,state.messages,state.billPayments,today)
  return view
}

function persist(fields,reason=auditReason(fields)) {
  const next = { ...state,...fields }
  if (reason) next.transactionAudit=appendAudit(state,next,reason)
  save(next)
  state = next
}

function detachAccounts(ids) {
  return {
    accountAssignments:Object.fromEntries(Object.entries(state.accountAssignments || {}).filter(([id])=>!ids.has(id))),
    accountPairs:Object.fromEntries(Object.entries(state.accountPairs || {}).filter(([,pair])=>!ids.has(pair.out) && !ids.has(pair.into)))
  }
}

function updateTransaction(input,today) {
  if (!input.id) {
    const fields = transactionInput(input,today)
    const id = 'manual-'+randomUUID()
    persist({ manual:{ ...state.manual,[id]:fields } })
    return
  }
  const entry=ledger(state).transactions.find(item=>item.id===input.id)
  requireInput(entry,'找不到要修改的交易')
  const editable=['manual','csv'].includes(entry.source)
  const edits={ ...state.edits }
  for (const item of entry.evidence) delete edits[item.entryId]
  if (input.action==='delete') {
    requireInput(editable,'只有手動補登或 CSV 匯入的交易可以刪除')
    const manual={ ...state.manual }
    delete manual[entry.id]
    persist({ manual,edits,...detachAccounts(new Set([entry.id])),...detachDetails(state,new Set([entry.id])) })
  } else if (input.action==='reset') {
    requireInput(entry.correction,'這筆交易沒有手動更正')
    persist({ edits })
  } else {
    const fields = transactionInput(input,today,(entry.kind==='unclassified' || entry.correction?.kind==='unclassified') ? transactionKinds : undefined)
    if (editable) {
      const { importId,templateId }=state.manual[entry.id] || {}
      persist({ manual:{ ...state.manual,[entry.id]:{ ...fields,...(importId?{ importId }:{}),...(templateId?{ templateId }:{}) } },edits })
    } else {
      const patch = Object.fromEntries(Object.entries(fields).filter(([key,value])=>value!==(entry.correction?.[key] ?? entry[key]) || (key==='category' && Object.hasOwn(entry.correction || {},key))))
      if (Object.keys(patch).length) edits[entry.id]={ updated:new Date().toISOString(), fields:patch }
      persist({ edits })
    }
  }
}

function updateBill(input,today) {
  const bill=currentLedger(today).bills.find(item=>item.key===input.id)
  requireInput(bill?.amount > 0 && ['paid','open','auto'].includes(input.action),'找不到可更新的帳單狀態')
  const billPayments={ ...state.billPayments }
  if (input.action==='auto') delete billPayments[bill.key]
  else if (input.action==='open') billPayments[bill.key]={ status:'open' }
  else billPayments[bill.key]={ status:'paid', date:today }
  persist({ billPayments })
}

function updateSubscription(input,today) {
  const subscriptions={ ...state.subscriptions }
  if (input.id) requireInput(Object.hasOwn(subscriptions,input.id),'這筆固定支出已移除')
  if (input.action==='delete') {
    requireInput(input.id,'找不到要移除的固定支出')
    delete subscriptions[input.id]
  } else {
    const suggestion=input.suggestion && recurringSuggestions(ledger(state).transactions,today).find(item=>item.key===input.suggestion)
    if (input.suggestion) requireInput(suggestion,'這筆建議已更新，請重新整理')
    const fields=suggestion ? { title:suggestion.title, currency:suggestion.currency, day:suggestion.day, amount:suggestion.amount } : subscriptionInput(input)
    const duplicate=Object.entries(subscriptions).some(([id,item])=>id!==input.id && item.currency===fields.currency && item.title.normalize('NFKC').toLowerCase()===fields.title.normalize('NFKC').toLowerCase())
    requireInput(!duplicate,'這筆固定支出已在追蹤中')
    const previous=subscriptions[input.id]
    const sameSchedule=previous && ['title','currency','day'].every(key=>previous[key]===fields[key])
    subscriptions[input.id || 'subscription-'+randomUUID()]={ ...fields,monitorFrom:sameSchedule?(previous.monitorFrom || state.recurringMonitorSince):today }
  }
  persist({ subscriptions })
}

function updateBudget(input,today) {
  const { key,limit }=budgetInput(input,today)
  const budgets={ ...state.budgets }
  if (input.action==='delete') delete budgets[key]
  else budgets[key]=limit
  persist({ budgets })
}

function updateCategoryRule(input) {
  const categoryRules={ ...state.categoryRules }
  if (input.id) requireInput(Object.hasOwn(categoryRules,input.id),'找不到要修改的分類規則')
  if (input.action==='delete') {
    requireInput(input.id,'找不到要移除的分類規則')
    delete categoryRules[input.id]
  } else {
    const created=categoryRules[input.id]?.created || new Date().toISOString()
    const rule=categoryRuleInput(input,state.sources.map(source=>source.id),created)
    categoryRules[input.id || 'rule-'+randomUUID()]=rule
  }
  persist({ categoryRules })
}


function importCsv(input) {
  requireInput(typeof input.attempt==='string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/.test(input.attempt),'請先預覽 CSV')
  const id='import-'+input.attempt
  const receipt=hash(JSON.stringify(input.templateId?[input.version,input.lines,input.templateId]:[input.version,input.lines])).toString('hex')
  const previous=state.importBatches?.[id]
  if (previous) {
    requireInput(!previous.undone && receipt===previous.receipt,'此預覽已使用，請重新預覽')
    return previous.ids.length
  }
  const preview=previewCsv(input.csv,ledger(state).transactions,localDate(),input.mapping)
  requireInput(input.version===preview.version,'資料在預覽後已變動，請重新預覽')
  requireInput(Array.isArray(input.lines) && input.lines.length && new Set(input.lines).size===input.lines.length,'請選取要匯入的資料列')
  const byLine=new Map(preview.rows.map(row=>[row.line,row]))
  const selected=input.lines.map(line=>byLine.get(line))
  const templateId=input.templateId
  if (templateId) {
    const template=Object.hasOwn(state.csvTemplates || {},templateId) && state.csvTemplates[templateId]
    requireInput(template && input.mapping && isDeepStrictEqual(template.mapping,csvMappingInput(input.mapping)),
      '欄位範本已變動，請重新選取範本及預覽')
  }
  requireInput(selected.every(row=>row?.entry),'無法匯入未通過驗證的資料列')
  const name=typeof input.name==='string'?input.name.trim().slice(0,120):''
  const manual={ ...state.manual }
  const ids=selected.map(row=>{
    const entryId='manual-'+randomUUID()
    manual[entryId]={ ...row.entry,importId:id,...(templateId?{ templateId }:{}) }
    return entryId
  })
  persist({ manual, importBatches:{ ...state.importBatches,[id]:{ name:name || '交易 CSV',created:new Date().toISOString(),ids,undone:false,receipt } } })
  return ids.length
}

function undoImport(id) {
  const batch=Object.hasOwn(state.importBatches || {},id) && state.importBatches[id]
  requireInput(batch && !batch.undone,'找不到可撤銷的匯入批次')
  const manual={ ...state.manual }
  const edits={ ...state.edits }
  const decisions={ ...state.decisions }
  const removed=new Set(batch.ids.filter(key=>manual[key]?.importId===id))
  for (const key of removed) { delete manual[key]; delete edits[key] }
  for (const key of Object.keys(decisions)) if (key.split('|').some(entryId=>removed.has(entryId))) delete decisions[key]
  const statementDecisions=Object.fromEntries(Object.entries(state.statementDecisions || {}).filter(([,value])=>!removed.has(value)))
  persist({ manual,edits,decisions,statementDecisions,...detachAccounts(removed),...detachDetails(state,removed),importBatches:{ ...state.importBatches,[id]:{ ...batch,undone:true } } })
  return removed.size
}

function updateInstallment(input) {
  const installments={ ...state.installments }
  if (input.id) requireInput(Object.hasOwn(installments,input.id),'找不到要修改的分期')
  if (input.action==='delete') {
    requireInput(input.id,'找不到要移除的分期')
    delete installments[input.id]
  } else installments[input.id || 'installment-'+randomUUID()]=installmentInput(input)
  persist({ installments })
}

function updateAccount(input,today) {
  const accounts={ ...state.accounts }
  const existing=input.id && Object.hasOwn(accounts,input.id) && accounts[input.id]
  if (input.id) requireInput(existing,'找不到要修改的帳戶')
  const view=ledger(state)
  const assigned=input.id?view.transactions.filter(entry=>entryAliases(entry).some(id=>state.accountAssignments?.[id]?.account===input.id)):[]
  const checks=input.id?Object.values(state.balanceChecks || {}).filter(check=>check.account===input.id):[]
  if (input.action==='delete') {
    requireInput(!checks.length,'請先移除帳戶的餘額核對紀錄')
    requireInput(!Object.values(state.cashSchedules || {}).some(item=>item.account===input.id),'請先移除此帳戶的週期排程')
    requireInput(!Object.values(state.accountRules || {}).some(rule=>rule.account===input.id),'請先移除帳戶使用的歸戶規則')
    requireInput(existing && !assigned.length,'請先移除帳戶的交易歸屬')
    delete accounts[input.id]
    const accountAssignments=Object.fromEntries(Object.entries(state.accountAssignments || {}).filter(([,value])=>value.account!==input.id))
    persist({ accounts,accountAssignments })
    return
  }
  const item=accountInput(input,today)
  if (existing && existing.currency!==item.currency) requireInput(!Object.values(state.cashSchedules || {}).some(schedule=>schedule.account===input.id),'有週期排程的帳戶無法變更幣別')
  requireInput(assigned.every(entry=>entry.day>=item.opened && entry.currency===item.currency),'期初日期或幣別與已歸戶交易不相容')
  requireInput(checks.every(check=>check.day>=item.opened && existing.currency===item.currency),'期初日期或幣別與已有的餘額核對紀錄不相容')
  accounts[input.id || 'account-'+randomUUID()]=item
  persist({ accounts })
}

function assignAccount(input,today) {
  const view=ledger(state)
  const entry=view.transactions.find(item=>item.id===input.id)
  requireInput(entry && entry.kind!=='unclassified','請先確認交易類型或重新載入交易')
  const aliases=entryAliases(entry)
  const accountAssignments={ ...state.accountAssignments }
  const previous=accountView(view,state,today).assignments[input.id]
  const next=assignmentFor(state,entry,input,today)
  const changed=previous?.account!==next?.account || previous?.direction!==next?.direction
  const accountPairs=changed?Object.fromEntries(Object.entries(state.accountPairs || {}).filter(([,pair])=>!aliases.includes(pair.out) && !aliases.includes(pair.into))):state.accountPairs
  for (const id of aliases) delete accountAssignments[id]
  if (next) accountAssignments[entry.id]=next
  persist({ accountAssignments,accountPairs })
}

function pairAccountTransfer(input,today) {
  const accountPairs={ ...state.accountPairs }
  if (input.action==='delete') {
    requireInput(Object.hasOwn(accountPairs,input.id),'找不到已配對轉帳')
    delete accountPairs[input.id]
  } else {
    const view=accountView(ledger(state),state,today)
    const options=view.candidates.find(row=>row.out===input.out)
    requireInput(options?.into.includes(input.into),'轉帳資料已變動或兩筆交易無法配對')
    accountPairs['pair-'+randomUUID()]={ out:input.out,into:input.into }
  }
  persist({ accountPairs })
}

function updateBalanceCheck(input,today) {
  const balanceChecks={ ...state.balanceChecks }
  const existing=input.id && Object.hasOwn(balanceChecks,input.id) && balanceChecks[input.id]
  if (input.id) requireInput(existing,'找不到餘額核對紀錄')
  if (input.action==='delete') {
    requireInput(existing,'找不到要移除的餘額紀錄')
    delete balanceChecks[input.id]
  } else {
    const accountId=existing?.account || input.account
    const account=Object.hasOwn(state.accounts || {},accountId) && state.accounts[accountId]
    const record=balanceCheckInput(input,account,today)
    const duplicate=Object.entries(balanceChecks).find(([id,check])=>id!==input.id && check.account===accountId && check.day===record.day)
    requireInput(!duplicate,'此帳戶在該日期已有核對紀錄，請編輯原紀錄')
    balanceChecks[input.id || 'balance-'+randomUUID()]={ ...record,account:accountId,updated:new Date().toISOString() }
  }
  persist({ balanceChecks })
}

function updateBatch(input,today) {
  const view=ledger(state)
  if (input.action==='undo') {
    persist(undoBatch(state,view,input.id))
    return
  }
  const { fields,record }=applyBatch(state,view,input,today)
  const batchOperations=addBatchRecord(state.batchOperations,'batch-'+randomUUID(),record)
  persist({ ...fields,batchOperations })
}

function updateHolding(input,today) {
  const holdings={ ...state.holdings }
  const existing=input.id && Object.hasOwn(holdings,input.id) && holdings[input.id]
  if (input.id) requireInput(existing,'找不到要調整的資產或負債')
  if (input.action==='delete') {
    requireInput(existing,'找不到要移除的資產或負債')
    delete holdings[input.id]
  } else {
    const { name,kind,currency,day,amount }=holdingInput(input,today)
    requireInput(!existing || (existing.currency===currency && existing.kind===kind),'已建立的項目須沿用原種類和幣別')
    holdings[input.id || 'holding-'+randomUUID()]={ name,kind,currency,values:{ ...existing?.values,[day]:amount } }
  }
  persist({ holdings })
}

function updateExchangeRate(input,today) {
  const exchangeRates={ ...state.exchangeRates }
  if (input.id) requireInput(Object.hasOwn(exchangeRates,input.id),'找不到匯率紀錄')
  if (input.action==='delete') {
    requireInput(input.id,'找不到要移除的匯率')
    delete exchangeRates[input.id]
  } else {
    const row=rateInput(input,today)
    const duplicate=Object.entries(exchangeRates).find(([id,rate])=>id!==input.id && rate.day===row.day && rate.from===row.from && rate.to===row.to)
    requireInput(!duplicate || !input.id,'同日同方向的匯率已存在')
    exchangeRates[input.id || duplicate?.[0] || 'fx-'+randomUUID()]=row
  }
  persist({ exchangeRates })
}

function valuationInput(day,base,today) {
  requireInput(isCurrency(base) && validDay(day) && day<=today,'請選擇有效估值日期及基準幣別')
  return netWorth(state,day,base)
}

function updateNetWorth(input,today) {
  const netWorthSnapshots={ ...state.netWorthSnapshots }
  if (input.action==='delete') {
    requireInput(typeof input.id==='string' && Object.hasOwn(netWorthSnapshots,input.id),'找不到要移除的淨值快照')
    delete netWorthSnapshots[input.id]
  } else {
    const view=valuationInput(input.day,input.base,today)
    requireInput(view.rows.length && !view.overflow,'沒有可儲存的項目，或金額超出支援範圍')
    requireInput(input.revision===hash(JSON.stringify(view)).toString('hex'),'估值已變動，請重新檢查後再儲存')
    requireInput(!Object.values(netWorthSnapshots).some(item=>item.day===view.day && item.base===view.base),'同日期及基準幣別已有快照')
    netWorthSnapshots['net-worth-'+randomUUID()]=view
  }
  persist({ netWorthSnapshots })
}

function updateSchedule(input) {
  const cashSchedules={ ...state.cashSchedules }
  const existing=input.id && Object.hasOwn(cashSchedules,input.id) && cashSchedules[input.id]
  if (input.id) requireInput(existing,'找不到週期排程')
  if (input.action==='delete') {
    requireInput(existing,'找不到要移除的排程')
    delete cashSchedules[input.id]
    const scheduleLinks=Object.fromEntries(Object.entries(state.scheduleLinks || {}).filter(([key])=>!key.startsWith(input.id+'/')))
    persist({ cashSchedules,scheduleLinks })
    return
  }
  const account=Object.hasOwn(state.accounts || {},input.account) && state.accounts[input.account]
  const item=scheduleInput(input,account)
  const linkedMonths=Object.keys(state.scheduleLinks || {}).filter(key=>key.startsWith(input.id+'/')).map(key=>key.split('/')[1])
  if (existing && linkedMonths.length) {
    requireInput(existing.account===item.account && existing.kind===item.kind && existing.day===item.day &&
      linkedMonths.every(month=>month>=item.start && (!item.end || month<=item.end)),
    '已有配對的排程須保留帳戶、收付方向、每月日期，且起訖月份須包含已配對月份')
  }
  cashSchedules[input.id || 'schedule-'+randomUUID()]=item
  persist({ cashSchedules })
}

function updateScheduleLink(input,today) {
  const scheduleLinks={ ...state.scheduleLinks }
  if (input.action==='delete') {
    requireInput(Object.hasOwn(scheduleLinks,input.id),'找不到要解除的排程配對')
    delete scheduleLinks[input.id]
  } else {
    const view=ledger(state)
    const accounts=accountView(view,state,today)
    const occurrence=scheduledCashflow(state,view,accounts,today).occurrences.find(item=>item.id===input.id)
    requireInput(occurrence?.possible.includes(input.entry),'找不到符合此次排程的未配對交易')
    scheduleLinks[input.id]=input.entry
  }
  persist({ scheduleLinks })
}

function updateGoal(input) {
  const cashGoals={ ...state.cashGoals }
  if (input.id) requireInput(Object.hasOwn(cashGoals,input.id),'找不到這個儲蓄目標')
  if (input.action==='delete') {
    requireInput(input.id,'找不到可移除的儲蓄目標')
    delete cashGoals[input.id]
  } else cashGoals[input.id || 'goal-'+randomUUID()]=goalInput(input)
  persist({ cashGoals })
}

function updateClose(input,today) {
  requireInput(typeof input.month==='string' && monthPattern.test(input.month) && input.month<=today.slice(0,7),'請確認結帳月份')
  const monthlyCloses={ ...state.monthlyCloses }
  if (input.action==='reopen') delete monthlyCloses[input.month]
  else {
    const view=currentLedger(today)
    const accounts=accountView(view,state,today)
    const actual=closeView(view,accounts,monthlyCloses,today)[input.month]
    const digest=actual?.digest || closeView(view,accounts,{ ...monthlyCloses,[input.month]:{} },today)[input.month].digest
    requireInput(input.digest===digest || (!actual && input.digest===''),'帳務已更新，請重新核對')
    const notes=typeof input.notes==='string'?input.notes.trim():''
    requireInput(notes.length<=1000,'備註最多 1000 字')
    monthlyCloses[input.month]={ digest,notes,closedAt:new Date().toISOString() }
  }
  persist({ monthlyCloses })
}

function updateCsvTemplate(input) {
  const csvTemplates={ ...state.csvTemplates }
  if (input.id) requireInput(Object.hasOwn(csvTemplates,input.id),'找不到欄位範本')
  if (input.action==='delete') {
    requireInput(input.id,'找不到可移除的欄位範本')
    requireInput(!Object.values(state.accountRules || {}).some(rule=>rule.template===input.id),'請先移除使用此範本的歸戶規則')
    delete csvTemplates[input.id]
  } else {
    const name=typeof input.name==='string'?input.name.trim():''
    requireInput(name && name.length<=100,'請輸入範本名稱')
    const existing=Object.entries(csvTemplates).find(([,template])=>template.name===name)
    csvTemplates[input.id || existing?.[0] || 'csv-template-'+randomUUID()]={ name,mapping:csvMappingInput(input.mapping) }
  }
  persist({ csvTemplates })
}

function sourceDraft(source,input) {
  requireInput(!source.parser || !Object.hasOwn(input,'notificationFormat'),'此來源使用部署指定的自訂解析器')
  return sourceInput(input,state.sourceSettings?.[source.id])
}

function saveSourceSettings(input) {
  const source=state.sources.find(item=>item.id===input.id)
  requireInput(source,'找不到指定來源')
  const sourceSettings={ ...state.sourceSettings }
  if (input.action==='reset') delete sourceSettings[input.id]
  else sourceSettings[input.id]=sourceDraft(source,input)
  const sources=configuredSources(sourceSettings)
  persist({ sourceSettings,sources })
}

function retryPlan(ids,now) {
  const plan=planLocalRetry(state,ids,parserFor,now)
  const baseline=plan.changes.map(({ before,record:{ retryAt,...record } })=>[before,record])
  return { ...plan,revision:hash(JSON.stringify(baseline)).toString('hex') }
}

function applyRetry(plan,now) {
  const messages={ ...state.messages }
  for (const { record } of plan.changes) messages[record.id]=record
  const sources=[...Map.groupBy(plan.rows,row=>row.source)].map(([source,rows])=>{
    const days=rows.map(row=>localDate(new Date(row.received))).sort()
    const stats=sourceStats({ id:source },{ fromDay:days[0],toDay:days.at(-1) })
    stats.read=rows.length
    stats.updated=rows.filter(row=>!row.error).length
    stats.failed=rows.filter(row=>row.error && !messages[row.id].parsed?.bill?.detailIssue).length
    stats.detailIssues=rows.length-stats.updated-stats.failed
    stats.state=stats.failed || stats.detailIssues?'issues':'completed'
    return stats
  })
  const finished=now.toISOString()
  const status=sources.some(source=>source.state==='issues')?'issues':'completed'
  const run={ id:randomUUID(),kind:'retry',started:finished,finished,status,sources }
  persist({ messages,syncRuns:[run,...(state.syncRuns || [])].slice(0,40) },'retry')
  const fixed=plan.rows.filter(row=>!row.error).length
  return { fixed,remaining:plan.rows.length-fixed }
}

function sourceViews() {
  return state.sources.map(({ id,name,initial,type,cardName,coverage,coverageTypes,senders,subjects,enabled,lastSync,error,attempt,errorStreak,issueSince,gmailLabelId,notificationFormat,parser }) => ({
    id,name,initial,type,cardName,coverage,coverageTypes,senders,subjects,enabled,lastSync,error,attempt,errorStreak,issueSince,
    customized:Object.hasOwn(state.sourceSettings || {},id),parser:parser?'custom':notificationFormat?'mapping':'basic',
    formatOverride:state.sourceSettings?.[id]?.notificationFormat,
    deployedFormat:configured.find(item=>item.id===id)?.notificationFormat,
    labelRestricted:Boolean(gmailLabelId),
    failures:Object.values(state.messages).filter(entry=>entry.source===id && mailIssue(entry))
      .map(entry=>({ id:entry.id,subject:entry.subject,received:entry.received,retryAt:entry.retryAt,error:mailIssue(entry),
        retained:Boolean(entry.retryError || entry.parsed?.bill?.detailIssue && entry.parsed.bill.coverage==='details'),
        attachmentIssue:Boolean(entry.parsed?.bill?.detailIssue) }))
  }))
}

function recurringStatus(transactions,today) {
  return recurringView(transactions,state.subscriptions,today,state.recurringMonitorSince)
}

function alertsView(today=localDate(),view=currentLedger(today),reports=monthlyReports(view.transactions,state.budgets),sources=sourceViews(),
  subscriptions=recurringStatus(view.transactions,today).subscriptions) {
  return financeAlerts({ ...view,reports,sources,today,subscriptions })
}

function updatePushDevice(input) {
  requireInput(push,'此部署尚未設定裝置推播')
  const remove=input.action==='remove'
  const { id,subscription }=deviceInput(input.subscription,remove)
  const pushDevices={ ...state.pushDevices }
  if (remove) delete pushDevices[id]
  else {
    requireInput(pushDevices[id] || Object.keys(pushDevices).length<8,'已達 8 部推播裝置上限')
    pushDevices[id]={ subscription,seen:pushDevices[id]?.seen || [] }
  }
  persist({ pushDevices })
}

let pushWorking=false
async function deliverAlerts() {
  if (!push || !state.refresh || pushWorking || !Object.keys(state.pushDevices || {}).length) return
  pushWorking=true
  try {
    const ids=alertsView().map(alert=>alert.id)
    for (const [id,device] of Object.entries(state.pushDevices)) {
      const fresh=ids.filter(key=>!device.seen.includes(key))
      if (!fresh.length) continue
      let next
      try {
        await push.send(device.subscription)
        next={ ...device,seen:[...device.seen,...fresh].slice(-500) }
      } catch (error) {
        if (![404,410].includes(error.statusCode)) {
          console.warn('Device push attempt failed:',error.statusCode || error.code || 'network error')
          continue
        }
      }
      // A user may remove or replace this device while a send is in flight.
      if (state.pushDevices[id]!==device) continue
      const pushDevices={ ...state.pushDevices }
      if (next) pushDevices[id]=next
      else delete pushDevices[id]
      persist({ pushDevices })
    }
  } finally { pushWorking=false }
}
if (push) setInterval(()=>deliverAlerts().catch(error=>console.error('Device push failed:',error.message)),60_000).unref()

function snapshot() {
  const today = localDate()
  const view = currentLedger(today)
  const reports=monthlyReports(view.transactions,state.budgets)
  const sources=sourceViews()
  const recurring=recurringStatus(view.transactions,today)
  const accounts=accountView(view,state,today)
  const installments=installmentsView(state.installments,today)
  const schedules=scheduledCashflow(state,view,accounts,today)
  const monthlyCloses=closeView(view,accounts,state.monthlyCloses,today)
  const csvTemplates=Object.entries(state.csvTemplates || {}).map(([id,template])=>({ ...template,id })).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'))
  const importBatches=Object.entries(state.importBatches || {}).map(([id,batch])=>({
    id,name:batch.name,created:batch.created,count:batch.ids.length,undone:batch.undone,
    active:batch.ids.filter(key=>state.manual?.[key]?.importId===id).length
  })).sort((a,b)=>b.created.localeCompare(a.created))
  const batchOperations=Object.entries(state.batchOperations || {}).reverse().map(([id,batch])=>({
    id,operation:batch.operation,created:batch.created,count:Object.keys(batch.anchors).length,undone:batch.undone
  }))
  return {
    ...view, reports, sources,syncRuns:state.syncRuns || [], importBatches, accounts, monthlyCloses,csvTemplates,batchOperations,
    projects:projectSummary(state.projects,view.transactions),
    accountRules:Object.entries(state.accountRules || {}).map(([id,rule])=>({ ...rule,id })),
    cashflow:cashflowView(view,accounts,installments,state.cashGoals,today,schedules),installments,
    schedules:{ rules:schedules.schedules,occurrences:schedules.occurrences },wealth:holdingsView(state), pushKey:push?.publicKey || null, alerts:alertsView(today,view,reports,sources,recurring.subscriptions),
    categoryRules:sortedRules(state.categoryRules), ...recurring, currencies:Object.keys(zones), categories,
    demo:!real, connected:!real || Boolean(state.refresh), autoSync:!real || state.autoSync!==false,
    gmailNeedsPreview:gmailNeedsPreview(),gmailReauthorize:real && Boolean(state.gmailReauthorize),statementPdfEnabled,
    statementOcrEnabled:Boolean(ocrLanguages),today
  }
}

export const server = createServer(async (request,response) => {
  response.setHeader('X-Content-Type-Options','nosniff')
  response.setHeader('Referrer-Policy','no-referrer')
  response.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'self'; form-action 'self'")
  const url = new URL(request.url,'http://local')
  const path = url.pathname
  const cookies = Object.fromEntries((request.headers.cookie || '').split(/;\s*/).filter(item => item.includes('=')).map(item => item.split('=',2)))
  const authorized = !real || (state.session?.expiry > Date.now() && cookies.br_session && equal(hash(cookies.br_session).toString('hex'),state.session.value))
  try {
    if (request.method==='GET' && path==='/healthz') return data(response,{ status:'ok' })
    if (request.method === 'GET' && ['/auth/google','/auth/login'].includes(path) && real) {
      for (const [key,entry] of oauth) if (entry.expiry < Date.now()) oauth.delete(key)
      const nonce = random()
      const verifier = random()
      const loginOnly=path==='/auth/login'
      oauth.set(nonce,{ verifier,loginOnly,expiry:Date.now()+600_000 })
      response.setHeader('Set-Cookie',cookie('br_oauth',nonce,600))
      const query = new URLSearchParams({
        client_id:config.clientId, redirect_uri:config.origin + '/auth/callback', response_type:'code',
        scope:loginOnly?'openid email':'openid email '+gmailScope,state:nonce,login_hint:config.owner,
        ...(loginOnly?{}:{ access_type:'offline',prompt:'consent' }),
        code_challenge:hash(verifier).toString('base64url'), code_challenge_method:'S256'
      })
      return redirect(response,'https://accounts.google.com/o/oauth2/v2/auth?' + query)
    }
    if (request.method === 'GET' && path === '/auth/callback' && real) {
      const authFailed=reason=>redirect(response,'/?auth='+reason+(authorized?'#sources':''))
      const nonce = url.searchParams.get('state')
      const entry = oauth.get(nonce)
      if (!entry || entry.expiry < Date.now() || !equal(nonce,cookies.br_oauth) || !url.searchParams.has('code')) return authFailed('failed')
      oauth.delete(nonce)
      try {
        const grant = await token(config,{ grant_type:'authorization_code', code:url.searchParams.get('code'), redirect_uri:config.origin + '/auth/callback', code_verifier:entry.verifier })
        const user = await getProfile(grant.access_token)
        if (!user.email_verified || user.email?.toLowerCase() !== config.owner || (state.owner && state.owner !== user.sub)) return authFailed('owner')
        const sid = random()
        const session={ value:hash(sid).toString('hex'),expiry:Date.now()+30*86400_000 }
        if (entry.loginOnly) persist({ owner:user.sub,session })
        else {
          if (gmailDisconnecting || (!grant.refresh_token && (!state.refresh || state.gmailReauthorize)) ||
            (grant.scope && !grant.scope.split(/\s+/).includes(gmailScope))) return authFailed('failed')
          persist({ owner:user.sub,session,refresh:grant.refresh_token || state.refresh,gmailReauthorize:false,
            ...(!state.refresh?{ autoSync:false }:{}) })
        }
        response.setHeader('Set-Cookie',[cookie('br_session',sid,30*86400),cookie('br_oauth','',0)])
        if (!entry.loginOnly && state.autoSync!==false) Promise.resolve(pending).catch(()=>{}).then(()=>{
          if (state.refresh && state.autoSync!==false && !state.gmailReauthorize) return runSync('startup')
        }).catch(error => console.error('Login sync failed:',error.message))
        return redirect(response,authorized?'/#sources':'/')
      } catch (error) {
        console.error('OAuth failed:',error.message)
        return authFailed('failed')
      }
    }
    if (path.startsWith('/api/')) {
      if (!authorized) return data(response,{ login:true },401)
      if (request.method === 'GET' && path === '/api/dashboard') return data(response,snapshot())
      if (request.method === 'GET' && path === '/api/sync-history') return data(response,{ runs:state.syncRuns || [],sources:sourceViews() })
      if (request.method === 'GET' && path === '/api/gmail-trial') return data(response,{ trial:trialView() })
      if (request.method === 'GET' && path === '/api/source-coverage') {
        const today=localDate(),month=url.searchParams.get('month') || today.slice(0,7)
        requireInput(monthPattern.test(month) && month<=today.slice(0,7),'請選擇有效的月份')
        const view=sourceCoverage(state,ledger(state).bills,month)
        const revision=scanRevision()
        for (const source of view.sources) source.scan=scanCoverage(state.scans,source.source,revision,month,today)
        return data(response,view)
      }
      if (request.method === 'GET' && path === '/api/transaction-history') {
        const id=url.searchParams.get('id')
        const entry=ledger(state).transactions.find(row=>row.id===id)
        requireInput(entry,'找不到交易')
        return data(response,{ events:transactionHistory(state,entry) })
      }
      if (request.method === 'GET' && path === '/api/backups') return data(response,{ versions:backups.list() })
      if (request.method === 'GET' && path === '/api/backup-version') {
        const id=url.searchParams.get('id')
        const backup=backups.read(id)
        return download(response,'bill-radar-'+id+'.json','application/json',backup)
      }
      if (request.method === 'GET' && path === '/api/alerts') return data(response,{ alerts:alertsView() })
      if (request.method === 'GET' && path === '/api/import-template.csv') {
        return download(response,'bill-radar-import-template.csv','text/csv','\uFEFF交易日期,交易說明,類型,分類,金額,幣別,卡片末四碼\r\n')
      }
      if (request.method === 'GET' && path === '/api/backup') {
        return download(response,'bill-radar-backup-'+localDate()+'.json','application/json',JSON.stringify(createBackup(state,mode)))
      }
      if (request.method === 'GET' && path === '/api/export.csv') {
        const month=url.searchParams.get('month')
        const currency=url.searchParams.get('currency')
        requireInput((!month || /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) && (!currency || Object.hasOwn(zones,currency)),'月份或幣別無效')
        return download(response,'bill-radar'+(month?'-'+month:'')+'.csv','text/csv',exportCsv(ledger(state).transactions,state.sources,{ month,currency }))
      }
      if (request.method === 'GET' && path === '/api/annual.csv') {
        const year=url.searchParams.get('year'), currency=url.searchParams.get('currency')
        requireInput(typeof year==='string' && /^[1-9]\d{3}$/.test(year) && year<=localDate().slice(0,4) &&
          typeof currency==='string' && Object.hasOwn(zones,currency),'請選擇有效的年度與幣別')
        const reports=monthlyReports(ledger(state).transactions,state.budgets)
        return download(response,'bill-radar-'+year+'-'+currency+'-annual.csv','text/csv',annualCsv(reports,year,currency))
      }
      if (request.method === 'GET' && path === '/api/net-worth') {
        const id=url.searchParams.get('id')
        if (id) {
          requireInput(Object.hasOwn(state.netWorthSnapshots || {},id),'找不到淨值快照')
          return data(response,state.netWorthSnapshots[id])
        }
        const view=valuationInput(url.searchParams.get('day'),url.searchParams.get('base'),localDate())
        return data(response,{ ...view,revision:hash(JSON.stringify(view)).toString('hex') })
      }
      if (request.method === 'GET' && path === '/api/exchange-report') {
        const year=url.searchParams.get('year'),base=url.searchParams.get('base')
        requireInput(typeof year==='string' && /^[1-9]\d{3}$/.test(year) && year<=localDate().slice(0,4) && isCurrency(base),'請選擇有效的年度及基準幣別')
        return data(response,exchangeReport(ledger(state).transactions,state.exchangeRates,year,base))
      }
      if (request.method === 'GET' && path === '/api/reminder.ics') {
        const bill=currentLedger(localDate()).bills.find(item=>item.key===url.searchParams.get('bill'))
        requireInput(bill && ['pending','soon'].includes(bill.paymentStatus.state),'這期帳單目前沒有可下載的提醒')
        const source=state.sources.find(item=>item.id===bill.source)
        return download(response,'bill-radar-'+bill.period+'-'+bill.card+'.ics','text/calendar',billCalendar(bill,source?.cardName || source?.name || '信用卡'))
      }
      if (request.method !== 'POST') return data(response,{ error:'找不到此功能' },404)
      if (request.headers['sec-fetch-site'] === 'cross-site' || (real && request.headers.origin !== config.origin) || !request.headers['content-type']?.startsWith('application/json')) return data(response,{ error:'要求無效' },403)
      const limit=['/api/restore','/api/restore-preview'].includes(path)?backupLimit:
        path==='/api/statement-pdf/extract'?Math.ceil(PDF_LIMIT/3)*4+1024:
        path.startsWith('/api/retry/')?16*1024:
        path==='/api/source-settings'?32*1024:
        path.startsWith('/api/import/') || path.startsWith('/api/statement-csv/')?importRequestLimit:path==='/api/source-preview'?512*1024:8192
      const input = await readInput(request,limit)
      if (path === '/api/import/columns') return data(response,describeCsv(input.csv))
      if (path === '/api/import/preview') return data(response,{ ...previewCsv(input.csv,ledger(state).transactions,localDate(),input.mapping),attempt:randomUUID() })
      if (path === '/api/import/commit') {
        const added=importCsv(input)
        return data(response,{ ...snapshot(),importResult:{ added } })
      }
      if (path === '/api/import/undo') {
        const removed=undoImport(input.id)
        return data(response,{ ...snapshot(),importResult:{ removed } })
      }
      if (path === '/api/source-preview') {
        const source=state.sources.find(item=>item.id===input.id)
        requireInput(source,'找不到指定來源')
        const rules=input.draft?configuredSources({ ...state.sourceSettings,[source.id]:sourceDraft(source,input.draft) }).find(item=>item.id===source.id):source
        const sample=samplePreview(rules,input,parserFor(source.id,rules))
        const matching=matchingSources(state.sources.map(item=>item.id===source.id?rules:item),input.sender,input.subject)
        sample.rule.conflicts=matching.length>1 && matching.some(item=>item.id===source.id)?matching.map(item=>item.id):[]
        return data(response,sample)
      }
      if (path==='/api/statement-pdf/extract') {
        requireInput(statementPdfEnabled,'此部署尚未安裝 PDF 文字擷取工具')
        requireInput(input.forceOcr===undefined || typeof input.forceOcr==='boolean','PDF 擷取方式無效')
        const bill=openStatementForUpload(input.id)
        return data(response,await extractStatementPdf(input.pdf,bill.currency,{ languages:ocrLanguages,forceOcr:input.forceOcr }))
      }
      if (path === '/api/statement-csv/preview') return data(response,planStatementUpload(input).preview)
      if (path === '/api/statement-csv/commit') {
        if (pending) return data(response,{ error:'同步進行中，請稍後再匯入帳單明細' },409)
        const { messages,preview }=planStatementUpload(input)
        requireInput(input.revision===preview.revision,'帳單或對帳結果已變更，請重新預覽')
        persist({ messages },'statement-upload')
        return data(response,snapshot())
      }
      if (path === '/api/statement-csv/remove') {
        if (pending) return data(response,{ error:'同步進行中，請稍後再移除帳單明細' },409)
        const before=Object.hasOwn(state.messages,input.id)?state.messages[input.id]:null
        requireInput(before?.statementUpload && input.confirm===true,'找不到要移除的上傳明細')
        const { record }=planIngest(state,{ ...before,statementUpload:null },parserFor(before.source))
        requireInput(record.status==='ok' && !record.retryError,'目前無法重新解析帳單，請先修正來源')
        persist({ messages:{ ...state.messages,[before.id]:record } },'statement-upload')
        return data(response,snapshot())
      }
      if (path === '/api/sync-replay') {
        if (pending || gmailDisconnecting) return data(response,{ error:'同步或連線設定正在處理，請稍後再重跑' },409)
        const replay=replayInput(input,state.sources,localDate())
        if (real) requireInput(state.refresh && !gmailNeedsPreview(),'請先完成 Gmail 試跑及確認匯入')
        runSync('replay',replay).catch(error=>console.error('Replay failed:',error.message))
        return data(response,snapshot(),202)
      }
      if (path === '/api/gmail-trial') return data(response,{ trial:startTrial(input) },202)
      if (path === '/api/gmail-trial/confirm') {
        confirmTrial(input)
        return data(response,snapshot())
      }
      if (path === '/api/gmail-auto-sync') {
        requireInput(!gmailDisconnecting,'正在解除 Gmail 連線')
        requireInput(real && state.refresh && !gmailNeedsPreview() && typeof input.enabled==='boolean','請先完成 Gmail 試跑及確認匯入')
        persist({ autoSync:input.enabled })
        return data(response,snapshot())
      }
      if (path === '/api/gmail-disconnect') {
        requireInput(real && input.confirm===true,'請確認解除 Gmail 連線')
        if (pending || gmailDisconnecting || currentTrial()?.status==='running') {
          return data(response,{ error:'請等目前的 Gmail 作業完成，再解除連線' },409)
        }
        try { await disconnectGmail() }
        catch { return data(response,{ error:'暫時無法完成解除連線，請稍後重試' },502) }
        return data(response,snapshot())
      }
      if (path === '/api/backups') {
        backups.save(state,'manual')
        return data(response,{ versions:backups.list() },201)
      }
      if (path === '/api/restore-preview') {
        const { revision,added,retained,sections }=restorePlan(input)
        return data(response,{ revision,added,retained,sections })
      }
      if (path === '/api/restore') {
        requireInput(input.confirm === true,'請確認要合併還原備份')
        if (pending) return data(response,{ error:'同步進行中，請稍後再還原' },409)
        const { combined,added,retained,revision }=restorePlan(input)
        if (input.id!==undefined || input.revision!==undefined) {
          requireInput(input.revision===revision,'帳務或備份內容已變更，請重新預覽')
        }
        persist({ ...combined,sources:configuredSources(combined.sourceSettings) },'restore')
        return data(response,{ ...snapshot(), restore:{ added,retained } })
      } else if (path === '/api/transaction') {
        updateTransaction(input,localDate())
      } else if (path === '/api/transaction-split') {
        persist(changeSplit(state,ledger(state),input))
      } else if (path === '/api/advance') {
        persist(changeAdvance(state,ledger(state),input))
      } else if (path === '/api/repayment') {
        persist(changeRepayment(state,ledger(state),input,localDate()))
      } else if (path === '/api/account-rule') {
        persist(changeAccountRule(state,input))
      } else if (path === '/api/project') {
        persist(changeProject(state,input))
      } else if (path === '/api/transaction-labels') {
        persist(changeLabels(state,ledger(state),input))
      } else if (path === '/api/holding') {
        updateHolding(input,localDate())
      } else if (path === '/api/exchange-rate') {
        updateExchangeRate(input,localDate())
      } else if (path === '/api/net-worth-snapshot') {
        updateNetWorth(input,localDate())
      } else if (path === '/api/cash-schedule') {
        updateSchedule(input)
      } else if (path === '/api/cash-schedule-link') {
        updateScheduleLink(input,localDate())
      } else if (path === '/api/bill-payment') {
        updateBill(input,localDate())
      } else if (path === '/api/push') {
        updatePushDevice(input)
      } else if (path === '/api/installment') {
        updateInstallment(input)
      } else if (path === '/api/budget') {
        updateBudget(input,localDate())
      } else if (path === '/api/account') {
        updateAccount(input,localDate())
      } else if (path === '/api/balance-check') {
        updateBalanceCheck(input,localDate())
      } else if (path === '/api/transaction-batch') {
        updateBatch(input,localDate())
      } else if (path === '/api/account-assignment') {
        assignAccount(input,localDate())
      } else if (path === '/api/account-pair') {
        pairAccountTransfer(input,localDate())
      } else if (path === '/api/monthly-close') {
        updateClose(input,localDate())
      } else if (path === '/api/savings-goal') {
        updateGoal(input)
      } else if (path === '/api/csv-template') {
        updateCsvTemplate(input)
      } else if (path === '/api/category-rule') {
        updateCategoryRule(input)
      } else if (path === '/api/subscription') {
        updateSubscription(input,localDate())
      } else if (path === '/api/source-settings') {
        if (pending) return data(response,{ error:'請等目前同步完成，再更新來源規則' },409)
        saveSourceSettings(input)
      } else if (path === '/api/sync') {
        requireInput(!real || (state.refresh && !gmailDisconnecting),'請先連線 Gmail')
        requireInput(!gmailNeedsPreview(),'請先完成 Gmail 試跑及確認匯入')
        requireInput(state.sources.some(item=>item.enabled),'請先啟用至少一個同步來源')
        await runSync('manual')
      } else if (path === '/api/retry/preview') {
        const { rows,revision }=retryPlan(input.ids,new Date())
        return data(response,{ rows,revision })
      } else if (path === '/api/retry' || path === '/api/retry/commit') {
        if (pending) return data(response,{ error:'請等目前同步完成，再重新處理通知' },409)
        if (path==='/api/retry') {
          const record=Object.hasOwn(state.messages,input.id)?state.messages[input.id]:null
          if (!record || !mailIssue(record)) return data(response,{ error:'找不到待重試的通知' },404)
        }
        const now=new Date()
        const plan=retryPlan(path==='/api/retry'?[input.id]:input.ids,now)
        if (path==='/api/retry/commit') requireInput(input.revision===plan.revision,'通知已變更，請重新預覽')
        const retry=applyRetry(plan,now)
        return data(response,{ ...snapshot(),retry })
      } else if (path === '/api/review') {
        const view=ledger(state)
        if (input.type==='statement' && input.choice==='reset') {
          requireInput(Object.hasOwn(state.statementDecisions || {},input.id) &&
            view.bills.some(bill=>bill.reconciliation?.rows.some(row=>row.id===input.id)),'找不到已核對的帳單明細')
          const statementDecisions={ ...state.statementDecisions }
          delete statementDecisions[input.id]
          persist({ statementDecisions },'review')
          return data(response,snapshot())
        }
        const item = view.review.find(candidate => candidate.type === input.type && candidate.entry.id === input.id)
        if (!item) return data(response,{ error:'這筆資料已處理，請重新整理' },409)
        if (item.type === 'classification' && ['income','transfer'].includes(input.choice)) persist({ classifications:{ ...state.classifications,[item.entry.id]:input.choice } },'review')
        else if (item.type === 'statement' && (['add','ignore'].includes(input.choice) || item.options.some(option => option.id === input.choice))) persist({ statementDecisions:{ ...state.statementDecisions,[item.entry.id]:input.choice } },'review')
        else if (item.type === 'duplicate' && ['merge','separate'].includes(input.choice) && item.options.some(option => option.id === input.other)) persist({ decisions:{ ...state.decisions,[[item.entry.id,input.other].sort().join('|')]:input.choice } },'review')
        else return data(response,{ error:'核對選項無效' },400)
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
    if (error instanceof InputError && !response.headersSent) return data(response,{ error:error.message },400)
    if (!response.headersSent) data(response,{ error:request.method === 'POST' ? '處理失敗，請稍後重試' : '暫時無法載入資料' },500)
    else response.end()
    console.error(error.message)
  }
})
server.listen(port,'0.0.0.0',() => console.log('Bill Radar is running on port ' + server.address().port))
