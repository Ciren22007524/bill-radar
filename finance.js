import { validSourceSettings } from './source-config.js'
import { reportEffect } from './transaction-details.js'
import { annualSummary } from './public/reporting.js'
import { categories, dateValue, money, normalizeRuleText, transactionKinds, zones } from './ledger.js'

export class InputError extends Error {}

export function requireInput(condition, description) {
  if (!condition) throw new InputError(description)
}

const dayDistance = (first,second) => (Date.parse(second)-Date.parse(first))/86_400_000
const asText = value => typeof value === 'string' ? value.trim() : ''
const inCurrency = code => typeof code === 'string' && Object.hasOwn(zones,code)
const validTitle = value => Boolean(value && value.length <= 120)
const periodPattern = /^\d{4}-(0[1-9]|1[0-2])$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/
const cardPattern = /^\d{4}$/
const manualPattern = /^manual-[a-f\d-]{36}$/
const entryPattern = /^(?:(?:demo|gmail)-[\w-]+:\d+|manual-[a-f\d-]{36})$/
const limitedKinds = transactionKinds.filter(kind => kind !== 'unclassified')
const object = value => value && typeof value === 'object' && !Array.isArray(value)

function normalizedDay(value,today) {
  requireInput(typeof value === 'string' && datePattern.test(value) && (!today || value <= today),'請輸入有效的交易日期')
  try { return dateValue(value).day } catch { throw new InputError('請輸入有效的交易日期') }
}

export function transactionInput(input, today, allowedKinds=limitedKinds) {
  const title = asText(input.title)
  const currency = asText(input.currency)
  const card = asText(input.card)
  const kind = asText(input.kind)
  const day = normalizedDay(input.day,today)
  requireInput(validTitle(title),'請輸入 1 到 120 字的交易說明')
  requireInput(inCurrency(currency) && allowedKinds.includes(kind),'交易幣別或類型無效')
  requireInput(!card || cardPattern.test(card),'請輸入 4 位數的卡片末四碼')
  requireInput(categories.includes(input.category),'請選擇支出分類')
  let amount
  try { amount = money(input.amount,currency) } catch { throw new InputError('請輸入符合幣別精度的正數金額') }
  requireInput(amount > 0,'交易金額必須大於零')
  return { title,currency,card,kind,day,category:input.category,amount }
}

export function paymentStatuses(bills, messages, manual, today) {
  const candidates = new Map()
  for (const record of Object.values(messages)) {
    for (const payment of record.parsed?.transactions || []) {
      if (record.status !== 'ok' || record.parsed.bill || !payment.billPayment || !payment.card || payment.day > today) continue
      const options = bills.filter(bill => bill.amount > 0 && record.source === bill.source && payment.card === bill.card && payment.currency === bill.currency &&
        payment.amount === bill.amount && payment.day >= bill.period+'-01' && dayDistance(payment.day,bill.due) >= -14 &&
        dayDistance(payment.day,bill.due) <= 35 && (!payment.billPeriod || bill.period === payment.billPeriod))
      if (options.length !== 1) continue
      const key=options[0].key
      if (!candidates.has(key)) candidates.set(key,[])
      candidates.get(key).push({ date:payment.day, mail:record.id })
    }
  }
  for (const bill of bills) {
    const choice = manual?.[bill.key]
    const matches = candidates.get(bill.key) || []
    const days = dayDistance(today,bill.due)
    if (choice?.status === 'paid') bill.paymentStatus = { state:'paid', method:'manual', date:choice.date }
    else if (!choice && bill.amount === 0) bill.paymentStatus = { state:'no-due' }
    else if (!choice && matches.length === 1) bill.paymentStatus = { state:'paid', method:'notice', ...matches[0] }
    else bill.paymentStatus = { state:days<0?'overdue':days<=3?'soon':'pending', days, noticeCandidates:matches.length, overridden:choice?.status==='open' }
  }
}

const toCalendarDate = value => value.replaceAll('-','')
const utcStamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g,'')
const escapeCalendar = value => String(value).replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replaceAll(',','\\,').replaceAll(';','\\;')
const foldLine = line => {
  let length=0
  let folded=''
  for (const character of line) {
    const bytes=Buffer.byteLength(character)
    if (length+bytes>75) { folded+='\r\n '; length=1 }
    folded+=character
    length+=bytes
  }
  return folded
}

export function billCalendar(bill, cardName, now = new Date()) {
  const description = cardName + ' •••• ' + bill.card + '｜' + bill.period + '｜應繳 ' + bill.currency + ' ' + majorAmount(bill.amount,bill.currency)
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Bill Radar//Bill reminder//ZH',
    'BEGIN:VEVENT','UID:'+encodeURIComponent(bill.key)+'@bill-radar','DTSTAMP:'+utcStamp(now),
    'DTSTART:'+toCalendarDate(bill.due)+'T010000Z','DURATION:PT15M','SUMMARY:信用卡繳款截止',
    'DESCRIPTION:'+escapeCalendar(description),
    ...['-P3D','-P1D'].flatMap(trigger=>['BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:'+trigger,'DESCRIPTION:'+escapeCalendar(description),'END:VALARM']),
    'END:VEVENT','END:VCALENDAR',''].map(foldLine).join('\r\n')
}

function majorAmount(amount,code) {
  const places=zones[code]
  if (!places) return String(amount)
  const digits=String(Math.abs(amount)).padStart(places+1,'0')
  return (amount<0?'-':'')+digits.slice(0,-places)+'.'+digits.slice(-places)
}

export function exportCsv(transactions,sources,filter={}) {
  const sourceNames = new Map(sources.map(source=>[source.id,source.name]))
  sourceNames.set('manual','手動補登')
  sourceNames.set('csv','CSV 匯入')
  const safeCell = value => {
    let text=String(value ?? '')
    if (typeof value === 'string' && /^[\s\uFEFF]*[=+\-@\t\r\n]/.test(text)) text="'"+text
    return '"'+text.replaceAll('"','""')+'"'
  }
  const rows=transactions.filter(entry=>(!filter.month || entry.day.startsWith(filter.month)) && (!filter.currency || entry.currency===filter.currency))
  const labels={ expense:'支出', refund:'退款',income:'收入',transfer:'轉帳',unclassified:'待分類' }
  return '\uFEFF'+[['交易日期','交易說明','類型','分類','金額','幣別','來源','卡片末四碼','來源識別碼','手動更正','拆分','代墊還款來源','標籤'],
    ...rows.map(entry=>[entry.day,entry.title,labels[entry.kind],entry.category,majorAmount(entry.amount,entry.currency),entry.currency,
      [...new Set(entry.evidence.map(item=>sourceNames.get(item.source)||item.source))].join('、'),entry.card,
      entry.evidence.map(item=>item.id).join('、'),entry.correction?'是':'',
      entry.split?.parts.map(row=>row.category+' '+majorAmount(row.amount,entry.currency)).join('、') || '',
      entry.repayment?.original || '', (entry.tags || []).join('、')])
  ].map(row=>row.map(safeCell).join(',')).join('\r\n')+'\r\n'
}

export function annualCsv(reports,year,currency) {
  const { months,totals }=annualSummary(reports,year,currency)
  const row=(label,data)=>[label,currency,majorAmount(data.income,currency),majorAmount(data.expense,currency),majorAmount(data.balance,currency),data.count]
  return '\uFEFF'+[['月份','幣別','收入','淨支出','收支結餘','收支筆數'],...months.map(month=>row(month.month,month)),row('全年合計',totals)]
    .map(values=>values.join(',')).join('\r\n')+'\r\n'
}

function monthlyDate(month,day) {
  const [year,number]=month.split('-').map(Number)
  const max=new Date(Date.UTC(year,number,0)).getUTCDate()
  return month+'-'+String(Math.min(day,max)).padStart(2,'0')
}

const monthShift = (month,offset) => {
  const [y,m]=month.split('-').map(Number)
  return new Date(Date.UTC(y,m-1+offset,1)).toISOString().slice(0,7)
}

const normalizedMerchant = title => title.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'')

export function recurringSuggestions(transactions,today) {
  const cutoff=monthShift(today.slice(0,7),-3)
  const expenses=transactions.filter(entry=>entry.kind==='expense' && entry.day >= cutoff+'-01' && entry.day<=today && !entry.flagged && normalizedMerchant(entry.title))
  const groups=Map.groupBy(expenses,entry=>normalizedMerchant(entry.title)+'/'+entry.currency)
  const suggestions=[]
  for (const [key,rows] of groups) {
    const months=Map.groupBy(rows,entry=>entry.day.slice(0,7))
    const ordered=[...months.keys()].sort()
    if (ordered.length<2 || ordered.some(month=>months.get(month).length!==1)) continue
    const series=ordered.map(month=>months.get(month)[0])
    const latest=series.at(-1), previous=series.at(-2)
    if (monthShift(previous.day.slice(0,7),1)!==latest.day.slice(0,7) || Math.abs(Number(previous.day.slice(-2))-Number(latest.day.slice(-2)))>4) continue
    if (dayDistance(latest.day,today)>50) continue
    suggestions.push({ key,title:latest.title,currency:latest.currency, day:Number(latest.day.slice(-2)),amount:latest.amount })
  }
  return suggestions.sort((a,b)=>a.title.localeCompare(b.title,'zh-Hant'))
}

export function recurringView(transactions,tracked,today,monitorSince=today) {
  const suggestions=recurringSuggestions(transactions,today)
  const current=today.slice(0,7)
  const subscriptions=Object.entries(tracked || {}).map(([id,record])=>{
    const title=normalizedMerchant(record.title)
    const candidates=transactions.filter(row=>row.kind==='expense' && row.currency===record.currency && normalizedMerchant(row.title)===title && row.day<=today)
    const recent=candidates.filter(row=>!row.flagged)
    const latest=recent[0]
    const previous=latest && recent.find(row=>row.day.slice(0,7)<latest.day.slice(0,7))
    const thisMonth=monthlyDate(current,record.day)
    const next=thisMonth>=today && !recent.some(row=>row.day.startsWith(current)) ? thisMonth : monthlyDate(monthShift(current,1),record.day)
    const change=latest ? latest.amount-(previous?.amount ?? record.amount) : 0
    const anomalies=[current,monthShift(current,-1)].flatMap(period=>{
      const due=monthlyDate(period,record.day)
      if (due<(record.monitorFrom || monitorSince) || due>today) return []
      const matches=candidates.filter(row=>Math.abs(dayDistance(due,row.day))<=3)
      const confirmed=matches.filter(row=>!row.flagged)
      if (confirmed.length>1) return [{ period,due,level:'multiple',transactions:confirmed.map(({ id,day,amount })=>({ id,day,amount })) }]
      if (!matches.length && dayDistance(due,today)>3) return [{ period,due,level:'missing',transactions:[] }]
      return []
    })
    return { id,...record,next,latest,previousAmount:previous?.amount,change,anomalies }
  }).sort((a,b)=>a.next.localeCompare(b.next) || a.title.localeCompare(b.title,'zh-Hant'))
  return { subscriptions,suggestions:suggestions.filter(suggestion=>!subscriptions.some(item=>normalizedMerchant(item.title)+'/'+item.currency===suggestion.key)) }
}

export function subscriptionInput(input) {
  const title=asText(input.title)
  const currency=asText(input.currency)
  const day=Number(input.day)
  requireInput(validTitle(title) && inCurrency(currency) && Number.isInteger(day) && day>=1 && day<=31,'請確認固定支出的名稱、幣別和扣款日')
  let amount
  try { amount=money(input.amount,currency) } catch { throw new InputError('請輸入符合幣別精度的正數金額') }
  requireInput(amount>0,'固定支出金額必須大於零')
  return { title,currency,day,amount }
}

export function budgetKey(month,currency,category) {
  return [month,currency,category].join('/')
}

export function budgetInput(input,today) {
  const month=asText(input.month)
  const currency=asText(input.currency)
  const category=asText(input.category)
  requireInput(periodPattern.test(month) && month>= '0001-01' && (!today || month<=today.slice(0,7)) &&
    inCurrency(currency) && categories.includes(category),'請選擇有效的月份、幣別和預算分類')
  const key=budgetKey(month,currency,category)
  if (input.action==='delete') return { key }
  let limit
  try { limit=money(input.limit,currency) } catch { throw new InputError('請輸入符合幣別精度的預算金額') }
  requireInput(limit>0,'預算金額必須大於零')
  return { key, limit }
}

export function monthlyReports(transactions,budgets = {}) {
  const reports={}
  const get = (month,currency) => reports[month+'/'+currency] ||= { income:0, expense:0, balance:0, count:0, amounts:{}, budgets:{} }
  for (const entry of transactions) {
    const effect=reportEffect(entry)
    if (!effect) continue
    const report=get(entry.day.slice(0,7),entry.currency)
    report.count++
    report.income+=effect.income
    report.expense+=effect.expense
    for (const { category,amount } of effect.spending) report.amounts[category]=(report.amounts[category] || 0)+amount
  }
  for (const [key,limit] of Object.entries(budgets)) {
    const [month,currency,category]=key.split('/')
    const report=get(month,currency)
    const spent=report.amounts[category] || 0
    report.budgets[category]={ limit, spent, remaining:limit-spent }
  }
  for (const report of Object.values(reports)) report.balance=report.income-report.expense
  return reports
}

const rulePattern = /^rule-[a-f\d-]{36}$/
const baseBackupFields = ['messages','manual','edits','decisions','classifications','statementDecisions','billPayments','subscriptions']
const optionalBackupFields = ['budgets','categoryRules','importBatches','installments','accounts','accountAssignments','accountPairs','monthlyCloses','cashGoals','csvTemplates','balanceChecks','splits','advances','repayments','accountRules','projects','transactionLabels','holdings','exchangeRates','netWorthSnapshots','cashSchedules','scheduleLinks','sourceSettings']
const backupFields = [...baseBackupFields,...optionalBackupFields]

function validRule(rule,sourceIds) {
  return object(rule) && typeof rule.keyword==='string' && validTitle(normalizeRuleText(rule.keyword)) &&
    ['contains','exact'].includes(rule.mode) && (rule.source==='' || sourceIds.includes(rule.source)) &&
    categories.includes(rule.category) && Number.isInteger(rule.priority) && rule.priority>=1 && rule.priority<=999 &&
    typeof rule.enabled==='boolean' && typeof rule.created==='string' && Number.isFinite(Date.parse(rule.created))
}

export function categoryRuleInput(input,sourceIds,created) {
  const rule={
    keyword:asText(input.keyword), mode:asText(input.mode), source:asText(input.source),
    category:asText(input.category), priority:Number(input.priority), enabled:input.enabled, created
  }
  requireInput(validRule(rule,sourceIds) && rule.keyword.length<=120,'請確認關鍵字、來源、分類及 1 到 999 的優先順序')
  return rule
}

const mailPattern = /^(?:demo|gmail)-[\w-]+$/
const sharePattern = /^share-[a-f\d-]{36}$/
const projectPattern = /^project-[a-f\d-]{36}$/
const accountRulePattern = /^account-rule-[a-f\d-]{36}$/
const accountPattern = /^account-[a-f\d-]{36}$/
const pairPattern = /^pair-[a-f\d-]{36}$/
const goalPattern = /^goal-[a-f\d-]{36}$/
const csvTemplatePattern = /^csv-template-[a-f\d-]{36}$/
const importPattern = /^import-[a-f\d-]{36}$/
const installmentPattern = /^installment-[a-f\d-]{36}$/
const subscriptionPattern = /^subscription-[a-f\d-]{36}$/
const validAmount = (value, allowZero=false) => Number.isSafeInteger(value) && value>=(allowZero?0:1)
const validDay = value => { try { return datePattern.test(value) && normalizedDay(value) === value } catch { return false } }
const optionalText = value => value === undefined || typeof value === 'string'
const validCard = value => value === '' || (typeof value === 'string' && cardPattern.test(value))
const validFields = entry => object(entry) && typeof entry.title === 'string' && entry.title.length > 0 &&
  validAmount(entry.amount) && inCurrency(entry.currency) && transactionKinds.includes(entry.kind) &&
  categories.includes(entry.category) && validDay(entry.day) && validCard(entry.card)
export const validParsed = parsed => object(parsed) && Array.isArray(parsed.transactions) &&
  parsed.transactions.every(row => validFields(row) && (row.time === null || Number.isFinite(row.time)) &&
    (row.lineId===undefined || Number.isSafeInteger(row.lineId) && row.lineId>=0) &&
    ['payment','reference','original','billPeriod','statementType'].every(key=>optionalText(row[key])) &&
    (row.billPayment === undefined || typeof row.billPayment === 'boolean')) &&
  new Set(parsed.transactions.map((row,index)=>row.lineId ?? index)).size===parsed.transactions.length &&
  (!parsed.bill || (object(parsed.bill) && periodPattern.test(parsed.bill.period) && typeof parsed.bill.card === 'string' &&
    cardPattern.test(parsed.bill.card) && inCurrency(parsed.bill.currency) && validAmount(parsed.bill.amount,true) &&
    validDay(parsed.bill.due) && ['details','total'].includes(parsed.bill.coverage) &&
    (parsed.bill.detailSource===undefined || ['csv','upload'].includes(parsed.bill.detailSource)) && optionalText(parsed.bill.detailIssue) &&
    (parsed.bill.detailOrigin===undefined || (parsed.bill.detailSource==='upload' && parsed.bill.detailOrigin==='pdf')) &&
    parsed.bill.count === parsed.transactions.length && ((!parsed.bill.start && !parsed.bill.end) ||
    (validDay(parsed.bill.start) && validDay(parsed.bill.end) && parsed.bill.start <= parsed.bill.end))))

function validQuote(value) {
  return object(value) && inCurrency(value.from) && inCurrency(value.to) && value.from!==value.to && validDay(value.day) &&
    typeof value.rate==='string' && /^\d{1,9}(?:\.\d{1,10})?$/.test(value.rate) && /[1-9]/.test(value.rate)
}

function validatesBackup(section,key,value,sourceIds) {
  if (section==='accounts') return accountPattern.test(key) && object(value) && typeof value.name==='string' && validTitle(value.name) &&
    ['bank','cash','wallet'].includes(value.type) && inCurrency(value.currency) && validDay(value.opened) && Number.isSafeInteger(value.opening) &&
    (value.salary===undefined || (object(value.salary) && validDay(value.salary.day) && validAmount(value.salary.amount)))
  if (section==='balanceChecks') return /^balance-[a-f\d-]{36}$/.test(key) && object(value) &&
    typeof value.account==='string' && accountPattern.test(value.account) && validDay(value.day) && Number.isSafeInteger(value.observed) &&
    typeof value.notes==='string' && value.notes.length<=1000 && typeof value.updated==='string' && Number.isFinite(Date.parse(value.updated))
  if (section==='accountAssignments') return entryPattern.test(key) && object(value) && typeof value.account==='string' &&
    accountPattern.test(value.account) && ['in','out'].includes(value.direction)
  if (section==='accountPairs') return pairPattern.test(key) && object(value) && typeof value.out==='string' && typeof value.into==='string' &&
    value.out!==value.into && entryPattern.test(value.out) && entryPattern.test(value.into)
  if (section==='monthlyCloses') return periodPattern.test(key) && object(value) && typeof value.digest==='string' &&
    /^[a-f\d]{64}$/.test(value.digest) && typeof value.notes==='string' && value.notes.length<=1000 &&
    typeof value.closedAt==='string' && Number.isFinite(Date.parse(value.closedAt))
  if (section==='cashGoals') return goalPattern.test(key) && object(value) && typeof value.title==='string' && validTitle(value.title) &&
    inCurrency(value.currency) && validAmount(value.target) && validAmount(value.saved,true) && (value.due==='' || validDay(value.due))
  if (section==='csvTemplates') {
    if (!csvTemplatePattern.test(key) || !object(value) || typeof value.name!=='string' || !validTitle(value.name) || !object(value.mapping)) return false
    const { columns,mode,dateFormat,defaultCurrency }=value.mapping
    if (!object(columns) || !['kind','signed','reverse','split'].includes(mode) || !['auto','roc','dmy','mdy'].includes(dateFormat) || !inCurrency(defaultCurrency)) return false
    const required=['date','title',...(mode==='kind'?['kind','amount']:mode==='split'?['debit','credit']:['amount'])]
    const allowed=[...required,'category','currency','card']
    return required.every(key=>Object.hasOwn(columns,key)) &&
      Object.entries(columns).every(([key,label])=>allowed.includes(key) && typeof label==='string' && validTitle(label)) &&
      new Set(Object.values(columns)).size===Object.keys(columns).length
  }
  if (section==='sourceSettings') return sourceIds.includes(key) && validSourceSettings(value)
  if (section==='holdings') return /^holding-[a-f\d-]{36}$/.test(key) && object(value) && typeof value.name==='string' &&
    value.name.trim().length>0 && value.name.length<=100 && ['asset','liability'].includes(value.kind) && inCurrency(value.currency) &&
    object(value.values) && Object.keys(value.values).length>0 && Object.entries(value.values).every(([day,amount])=>validDay(day) && validAmount(amount,true))
  if (section==='exchangeRates') return /^fx-[a-f\d-]{36}$/.test(key) && validQuote(value)
  if (section==='netWorthSnapshots') {
    return /^net-worth-[a-f\d-]{36}$/.test(key) && object(value) && validDay(value.day) && inCurrency(value.base) &&
      object(value.original) && Object.entries(value.original).every(([code,amount])=>inCurrency(code) && Number.isSafeInteger(amount)) &&
      value.overflow===false && Array.isArray(value.missing) && value.missing.every(inCurrency) && Array.isArray(value.rows) &&
      value.rows.every(row=>object(row) && typeof row.name==='string' && inCurrency(row.currency) && Number.isSafeInteger(row.amount) &&
        (row.converted===null || Number.isSafeInteger(row.converted)) && ['account','asset','liability','card'].includes(row.type) &&
        validDay(row.day) && (row.quote===null || (validQuote(row.quote) && typeof row.quote.inverse==='boolean'))) &&
      (value.totals===null || (object(value.totals) && validAmount(value.totals.assets,true) && validAmount(value.totals.liabilities,true) &&
        value.totals.net===value.totals.assets-value.totals.liabilities))
  }
  if (section==='cashSchedules') return /^schedule-[a-f\d-]{36}$/.test(key) && object(value) && typeof value.name==='string' &&
    value.name.trim().length>0 && value.name.length<=100 && ['income','expense'].includes(value.kind) &&
    typeof value.account==='string' && accountPattern.test(value.account) && validAmount(value.amount) &&
    Number.isInteger(value.day) && value.day>=1 && value.day<=31 && typeof value.start==='string' && periodPattern.test(value.start) &&
    (value.end==='' || (typeof value.end==='string' && periodPattern.test(value.end) && value.end>=value.start))
  if (section==='scheduleLinks') {
    const [id,month,...extra]=key.split('/')
    return !extra.length && /^schedule-[a-f\d-]{36}$/.test(id) && periodPattern.test(month) &&
      typeof value==='string' && entryPattern.test(value)
  }
  if (section==='splits' || section==='advances' || section==='repayments') {
    if (!entryPattern.test(key) || !object(value) || !inCurrency(value.currency) || !validAmount(value.amount) ||
      typeof value.updated!=='string' || !Number.isFinite(Date.parse(value.updated))) return false
    if (section==='splits') return Array.isArray(value.parts) && value.parts.length>=2 && value.parts.length<=12 &&
      value.parts.every(row=>object(row) && categories.includes(row.category) && validAmount(row.amount)) &&
      new Set(value.parts.map(row=>row.category)).size===value.parts.length && value.parts.reduce((sum,row)=>sum+row.amount,0)===value.amount
    if (section==='advances') return Array.isArray(value.shares) && value.shares.length>0 && value.shares.length<=12 &&
      value.shares.every(row=>object(row) && typeof row.id==='string' && sharePattern.test(row.id) && typeof row.name==='string' &&
        row.name.trim().length>0 && row.name.length<=60 && validAmount(row.amount)) &&
      new Set(value.shares.map(row=>row.id)).size===value.shares.length && value.shares.reduce((sum,row)=>sum+row.amount,0)<=value.amount
    return typeof value.original==='string' && entryPattern.test(value.original) && typeof value.person==='string' && sharePattern.test(value.person)
  }
  if (section==='projects') return projectPattern.test(key) && object(value) && typeof value.name==='string' &&
    value.name.trim().length>0 && value.name.length<=80 && typeof value.notes==='string' && value.notes.length<=500
  if (section==='transactionLabels') return entryPattern.test(key) && object(value) &&
    (value.project==='' || typeof value.project==='string' && projectPattern.test(value.project)) &&
    Array.isArray(value.tags) && value.tags.length<=8 && value.tags.every(tag=>typeof tag==='string' && tag.trim().length>0 && tag.length<=24) &&
    typeof value.updated==='string' && Number.isFinite(Date.parse(value.updated))
  if (section==='accountRules') return accountRulePattern.test(key) && object(value) && typeof value.name==='string' && validTitle(value.name) &&
    typeof value.account==='string' && accountPattern.test(value.account) && typeof value.source==='string' &&
    (value.source==='' || ['csv',...sourceIds].includes(value.source)) && validCard(value.card) &&
    (value.template==='' || typeof value.template==='string' && csvTemplatePattern.test(value.template)) &&
    Boolean(value.source || value.card || value.template) && ['', 'out','in'].includes(value.transfer) && typeof value.enabled==='boolean'
  if (section==='budgets') {
    const [month,currency,category,...extra]=key.split('/')
    return !extra.length && periodPattern.test(month) && month >= '0001-01' &&
      inCurrency(currency) && categories.includes(category) && validAmount(value)
  }
  if (section==='categoryRules') return rulePattern.test(key) && validRule(value,sourceIds)
  if (section==='messages') {
    return mailPattern.test(key) && object(value) && value.id===key && sourceIds.includes(value.source) &&
      typeof value.received === 'string' && Number.isFinite(Date.parse(value.received)) &&
      typeof value.subject === 'string' && typeof value.body === 'string' &&
      (value.attachment===undefined || object(value.attachment) &&
        (typeof value.attachment.text==='string' && Buffer.byteLength(value.attachment.text)<=768*1024 ||
          typeof value.attachment.issue==='string' && value.attachment.issue.length<=300)) &&
      (value.statementUpload===undefined || object(value.statementUpload) &&
        typeof value.statementUpload.text==='string' && Buffer.byteLength(value.statementUpload.text)<=256*1024 &&
        (value.statementUpload.origin===undefined || value.statementUpload.origin==='pdf') &&
        periodPattern.test(value.statementUpload.period) && cardPattern.test(value.statementUpload.card) && inCurrency(value.statementUpload.currency)) &&
      (value.nextStatementId===undefined || Number.isSafeInteger(value.nextStatementId) && value.nextStatementId>=0 &&
        Array.isArray(value.parsed?.transactions) &&
        value.parsed.transactions.every(row=>Number.isSafeInteger(row?.lineId) && row.lineId<value.nextStatementId)) &&
      (value.status==='ok' ? validParsed(value.parsed) && optionalText(value.retryError) : value.status==='error' && typeof value.error === 'string')
  }
  if (section==='manual') return manualPattern.test(key) && validFields(value) &&
    (value.importId===undefined || typeof value.importId==='string' && importPattern.test(value.importId)) &&
    (value.templateId===undefined || typeof value.templateId==='string' && csvTemplatePattern.test(value.templateId))
  if (section==='importBatches') return importPattern.test(key) && object(value) &&
    typeof value.created==='string' && Number.isFinite(Date.parse(value.created)) &&
    typeof value.name==='string' && validTitle(value.name) && Array.isArray(value.ids) && value.ids.length<=400 &&
    value.ids.every(id=>typeof id==='string' && manualPattern.test(id)) && typeof value.undone==='boolean' && (value.receipt===undefined || typeof value.receipt==='string' && /^[a-f\d]{64}$/.test(value.receipt))
  if (section==='installments') return installmentPattern.test(key) && object(value) && typeof value.title==='string' &&
    validTitle(value.title) && inCurrency(value.currency) && validCard(value.card) && typeof value.start==='string' &&
    /^[1-9]\d{3}-/.test(value.start) && periodPattern.test(value.start) && value.start<'9990-01' &&
    Number.isInteger(value.periods) && value.periods>=1 && value.periods<=120 && validAmount(value.amount) &&
    Number.isSafeInteger(value.amount*value.periods)
  if (section==='edits') {
    const accepted = {
      title:value=>typeof value==='string' && validTitle(value),
      amount:validAmount, currency:inCurrency, day:validDay,
      category:value=>categories.includes(value), card:validCard, kind:value=>transactionKinds.includes(value)
    }
    return entryPattern.test(key) && object(value) && typeof value.updated === 'string' && Number.isFinite(Date.parse(value.updated)) &&
      object(value.fields) && Object.entries(value.fields).every(([field,item])=>Object.hasOwn(accepted,field) && accepted[field](item))
  }
  if (section==='decisions') {
    const entries=key.split('|')
    return entries.length===2 && entries.every(id=>entryPattern.test(id)) && ['merge','separate'].includes(value)
  }
  if (section==='classifications') return entryPattern.test(key) && ['income','transfer'].includes(value)
  if (section==='statementDecisions') return entryPattern.test(key) && typeof value==='string' && (['add','ignore'].includes(value) || entryPattern.test(value))
  if (section==='billPayments') {
    const [source,card,period,currency,...extra]=key.split('/')
    return !extra.length && sourceIds.includes(source) && cardPattern.test(card) && periodPattern.test(period) && inCurrency(currency) &&
      object(value) && (value.status==='open' || (value.status==='paid' && validDay(value.date)))
  }
  if (section==='subscriptions') return subscriptionPattern.test(key) && object(value) && typeof value.title==='string' &&
    validTitle(value.title) && validAmount(value.amount) && inCurrency(value.currency) && Number.isInteger(value.day) && value.day>=1 && value.day<=31 &&
    (!Object.hasOwn(value,'monitorFrom') || validDay(value.monitorFrom))
  return false
}

export function createBackup(state,mode,now=new Date()) {
  return {
    app:'bill-radar', version:1, mode, exported:now.toISOString(), sourceIds:state.sources.map(source=>source.id).sort(),
    records:Object.fromEntries(backupFields.map(field=>[field,state[field] || {}]))
  }
}

export function mergeBackup(state,backup,mode) {
  requireInput(object(backup) && backup.app==='bill-radar' && backup.version===1 && backup.mode===mode,'備份格式、版本或工作區模式不符')
  const sourceIds=state.sources.map(source=>source.id).sort()
  requireInput(Array.isArray(backup.sourceIds) && JSON.stringify([...backup.sourceIds].sort())===JSON.stringify(sourceIds),'備份的來源 ID 與目前工作區不符')
  requireInput(object(backup.records) && baseBackupFields.every(field=>Object.hasOwn(backup.records,field)) &&
    Object.keys(backup.records).every(field=>backupFields.includes(field)),'備份缺少必要資料或包含不支援的欄位')
  const additions={}
  const sections={}
  let added=0, retained=0
  for (const section of backupFields) {
    const records=Object.hasOwn(backup.records,section) ? backup.records[section] : {}
    requireInput(object(records) && Object.entries(records).every(([key,value])=>validatesBackup(section,key,value,sourceIds)),'備份含有無效的 '+section+' 紀錄')
    const existing=state[section] || {}
    const incoming=Object.entries(records).filter(([key])=>!Object.hasOwn(existing,key))
    added+=incoming.length
    retained+=Object.keys(records).length-incoming.length
    sections[section]={ added:incoming.length,retained:Object.keys(records).length-incoming.length }
    additions[section]=Object.fromEntries(incoming)
  }
  const combined=Object.fromEntries(backupFields.map(field=>[field,{ ...state[field], ...additions[field] }]))
  for (const [id,row] of Object.entries(additions.manual)) {
    if (combined.importBatches[row.importId]?.undone) {
      delete combined.manual[id]
      added--
      retained++
      sections.manual.added--
      sections.manual.retained++
    }
  }
  return { combined, added, retained, sections }
}
