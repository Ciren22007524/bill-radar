import { createHash } from 'node:crypto'
import { requireInput, transactionInput } from './finance.js'
import { dateValue, money, normalizeRuleText, transactionKinds, zones } from './ledger.js'

export const CSV_LIMIT = 256 * 1024
const ROW_LIMIT = 400
const fields = {
  date:['交易日期','日期','date'], title:['交易說明','說明','店家','description','title','merchant'],
  kind:['類型','type','kind'], category:['分類','category'], amount:['金額','amount'],
  currency:['幣別','currency'], card:['卡片末四碼','card','last4']
}
const csvKinds = new Map(Object.entries({ 支出:'expense', 消費:'expense', 退款:'refund', 收入:'income', 轉帳:'transfer', 待分類:'unclassified',
  expense:'expense', refund:'refund', income:'income', transfer:'transfer', unclassified:'unclassified' }))

export function readCsv(text) {
  requireInput(typeof text==='string' && Buffer.byteLength(text)<=CSV_LIMIT,'CSV 檔案大小上限為 256 KB')
  const rows=[]
  let row=[], cell='', quoted=false, closed=false, line=1, start=1
  const finishCell = () => {
    requireInput(row.length<80,'CSV 每列最多支援 80 欄')
    row.push(cell)
    cell=''
    closed=false
  }
  const finishRow = () => {
    finishCell()
    if (row.some(value=>value.trim())) {
      rows.push({ line:start, cells:row })
      requireInput(rows.length<=ROW_LIMIT+1,'每批最多匯入 400 筆交易')
    }
    row=[]
  }
  for (let i=text.charCodeAt(0)===0xfeff?1:0;i<text.length;i++) {
    const char=text[i]
    if (quoted) {
      if (char==='"' && text[i+1]==='"') { cell+='"'; i++ }
      else if (char==='"') { quoted=false; closed=true }
      else { cell+=char; if (char==='\n' || (char==='\r' && text[i+1]!=='\n')) line++ }
    } else if (char===',') {
      finishCell()
    } else if (char==='\n' || char==='\r') {
      finishRow()
      if (char==='\r' && text[i+1]==='\n') i++
      start=++line
    } else if (char==='"' && !cell && !closed) {
      quoted=true
    } else {
      requireInput(char!=='"' && !closed,'CSV 第 '+line+' 列引號格式無效')
      cell+=char
    }
  }
  requireInput(!quoted,'CSV 第 '+start+' 列的欄位引號尚未關閉')
  if (row.length || cell || closed) finishRow()
  return rows
}

const fingerprint = entry => JSON.stringify([entry.day,normalizeRuleText(entry.title),entry.kind,entry.currency,entry.amount])
const matchCard = (first,second) => !first || !second || first===second

const mappingFields=['date','title','kind','category','amount','currency','card','debit','credit']

export function csvMappingInput(input) {
  requireInput(input && typeof input==='object' && !Array.isArray(input) && input.columns &&
    typeof input.columns==='object' && !Array.isArray(input.columns),'請設定 CSV 欄位')
  const mode=input.mode
  const dateFormat=input.dateFormat || 'auto'
  const defaultCurrency=input.defaultCurrency
  const columns=Object.fromEntries(mappingFields.flatMap(key=>{
    const value=input.columns[key]
    if (!value) return []
    requireInput(typeof value==='string' && value.trim() && value.length<=120,'CSV 欄名無效')
    return [[key,value.trim()]]
  }))
  requireInput(['kind','signed','reverse','split'].includes(mode) && ['auto','roc','dmy','mdy'].includes(dateFormat) &&
    typeof defaultCurrency==='string' && Object.hasOwn(zones,defaultCurrency),'請確認金額方式、日期格式與預設幣別')
  const base=['date','title']
  const selected=[...base,...(mode==='split'?['debit','credit']:mode==='kind'?['amount','kind']:['amount'])]
  requireInput(selected.every(key=>columns[key]) && new Set(Object.values(columns)).size===Object.keys(columns).length,'請選擇必要欄位，且每欄只可使用一次')
  const allowed=new Set([...selected,'category','currency','card'])
  return { mode,dateFormat,defaultCurrency,columns:Object.fromEntries(Object.entries(columns).filter(([key])=>allowed.has(key))) }
}

export function describeCsv(text) {
  const [header,...rows]=readCsv(text)
  requireInput(header && rows.length,'CSV 沒有可匯入的資料列')
  const labels=header.cells.map(value=>value.trim())
  const standard=['date','title','kind','amount','currency'].every(key=>
    labels.filter(label=>fields[key].includes(label.toLowerCase())).length===1)
  return { standard, columns:labels.map((label,index)=>({ label,samples:rows.slice(0,2).map(row=>(row.cells[index] || '').slice(0,80)) })) }
}

function mappedDate(value,format) {
  if (format==='auto') {
    if (/^\d{8}$/.test(value)) value=value.slice(0,4)+'-'+value.slice(4,6)+'-'+value.slice(6)
    return dateValue(value).day
  }
  if (format==='roc') {
    if (/^\d{5,7}$/.test(value)) value=value.slice(0,-4)+'/'+value.slice(-4,-2)+'/'+value.slice(-2)
    const parts=/^(?:民國\s*)?(\d{1,3})[/-](\d{1,2})[/-](\d{1,2})$/.exec(value)
    requireInput(parts && Number(parts[1])>=1,'民國日期格式無效')
    return dateValue((Number(parts[1])+1911)+'-'+parts[2]+'-'+parts[3]).day
  }
  const parts=/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value)
  requireInput(parts,'日期格式無效')
  return dateValue(parts[3]+'-'+(format==='dmy'?parts[2]+'-'+parts[1]:parts[1]+'-'+parts[2])).day
}

function mappedMoney(value,currency,mode) {
  if (mode==='kind') return { kind:csvKinds.get(value('kind').toLowerCase()), amount:value('amount') }
  if (mode==='split') {
    const debit=money(value('debit') || '0',currency)
    const credit=money(value('credit') || '0',currency)
    requireInput(Boolean(debit)!==Boolean(credit),'支出與收入欄應只有一欄為正數')
    return { kind:debit?'expense':'income', amount:debit?value('debit'):value('credit') }
  }
  const raw=value('amount').replace(/^\(([^()]+)\)$/,'-$1')
  const negative=raw.startsWith('-')
  return { kind:negative===(mode==='signed')?'expense':'income',amount:raw.replace(/^[+-]/,'') }
}

export function previewCsv(text,transactions,today,inputMapping) {
  const [header,...rows]=readCsv(text)
  requireInput(header && rows.length,'CSV 沒有可匯入的資料列')
  const labels=header.cells.map(value=>value.trim())
  const mapping=inputMapping?csvMappingInput(inputMapping):null
  const columns=Object.fromEntries((mapping?Object.entries(mapping.columns):Object.entries(fields)).map(([key,names])=>{
    const indices=labels.flatMap((label,index)=>(mapping?label===names:names.includes(label.toLowerCase()))?[index]:[])
    if (mapping) requireInput(indices.length===1,'找不到唯一的 CSV 欄位：'+names)
    else requireInput(indices.length<=1,'CSV 欄名重複：'+names[0])
    return [key,indices[0]]
  }))
  if (!mapping) requireInput(['date','title','kind','amount','currency'].every(key=>columns[key]!==undefined),'CSV 需含交易日期、交易說明、類型、金額與幣別欄位')
  const existing=Map.groupBy(transactions.filter(row=>row.title),fingerprint)
  const seen=new Map()
  const review=rows.map(({ line,cells })=>{
    const value=key=>cells[columns[key]]?.trim() || ''
    const title=value('title')
    try {
      requireInput(cells.length===labels.length,'欄位數量與標題列不同')
      const currency=value('currency').toUpperCase() || mapping?.defaultCurrency
      const { kind,amount }=mappedMoney(value,currency,mapping?.mode || 'kind')
      requireInput(kind,'類型請填支出、退款、收入、轉帳或待分類')
      const day=mappedDate(value('date'),mapping?.dateFormat || 'auto')
      const entry=transactionInput({ title,kind,day,amount,currency,card:value('card'),category:value('category') || '其他支出' },today,transactionKinds)
      const key=fingerprint(entry)
      const repeats=seen.get(key) || []
      const duplicate=(existing.get(key) || []).some(item=>matchCard(item.card,entry.card)) || repeats.some(item=>matchCard(item.card,entry.card))
      seen.set(key,[...repeats,entry])
      return { line,entry,status:duplicate?'duplicate':'ready' }
    } catch (error) {
      return { line,title:title.slice(0,120),status:'error',reason:error.message }
    }
  })
  const version=createHash('sha256').update(text).update(JSON.stringify([review,mapping])).digest('hex')
  return { rows:review, version }
}

export function installmentInput(input) {
  const title=typeof input.title==='string'?input.title.trim():''
  const currency=input.currency
  const card=typeof input.card==='string'?input.card.trim():''
  const start=input.start
  const periods=Number(input.periods)
  const startsValid=typeof start==='string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(start) && start<'9990-01'
  requireInput(title && title.length<=120 && Object.hasOwn(zones,currency) && (!card || /^\d{4}$/.test(card)) &&
    startsValid && Number.isInteger(periods) && periods>=1 && periods<=120,'請確認分期名稱、幣別、期別、卡片與期數')
  let amount
  try { amount=money(input.amount,currency) } catch { requireInput(false,'請輸入符合幣別精度的每期金額') }
  requireInput(amount>0 && Number.isSafeInteger(amount*periods),'每期金額必須大於零且總額不可超出支援範圍')
  return { title,currency,card,start,periods,amount }
}

const monthIndex = month => Number(month.slice(0,4))*12+Number(month.slice(5,7))-1
const fromMonthIndex = index => String(Math.floor(index/12)).padStart(4,'0')+'-'+String(index%12+1).padStart(2,'0')

export function installmentsView(items = {},today) {
  const current=monthIndex(today)
  const forecast=Array.from({length:6},(_,index)=>({ month:fromMonthIndex(current+index), totals:{}, count:0 }))
  const plans=Object.entries(items).map(([id,plan])=>{
    const start=monthIndex(plan.start)
    const end=start+plan.periods-1
    const next=Math.max(start,current)
    const remaining=Math.max(0,end-next+1)
    for (const row of forecast) {
      const index=monthIndex(row.month)
      if (index<start || index>end) continue
      row.count++
      row.totals[plan.currency]=(row.totals[plan.currency] || 0)+plan.amount
    }
    return { ...plan,id, end:fromMonthIndex(end), next:remaining?fromMonthIndex(next):'', remaining, total:remaining*plan.amount }
  }).sort((a,b)=>Number(!a.remaining)-Number(!b.remaining) || a.next.localeCompare(b.next) || a.title.localeCompare(b.title,'zh-Hant'))
  return { plans, forecast }
}

export const alertTypes = ['budget','bill','sync','recurring']

export function financeAlerts({ reports,bills,sources,today,subscriptions=[] }) {
  const alerts=[]
  for (const [key,report] of Object.entries(reports)) {
    if (!key.startsWith(today.slice(0,7)+'/')) continue
    const currency=key.split('/')[1]
    for (const [category,budget] of Object.entries(report.budgets)) {
      if (budget.spent<budget.limit*0.8) continue
      const level=budget.spent>=budget.limit?'exceeded':'near'
      alerts.push({ id:'budget/'+key+'/'+category+'/'+level,type:'budget',level,category,currency,...budget,route:'reports' })
    }
  }
  const cards=new Set()
  for (const bill of bills) {
    const key=[bill.source,bill.card,bill.currency].join('/')
    if (cards.has(key)) continue
    cards.add(key)
    if (!['soon','overdue'].includes(bill.paymentStatus.state)) continue
    alerts.push({ id:'bill/'+bill.key+'/'+bill.paymentStatus.state,type:'bill',level:bill.paymentStatus.state,bill:bill.mail,
      card:bill.card,source:bill.source,days:bill.paymentStatus.days,route:'bills' })
  }
  for (const source of sources) {
    if ((source.errorStreak || 0)<2 && source.failures.length<2) continue
    alerts.push({ id:'sync/'+source.id+'/'+(source.issueSince || '')+'/'+(source.error?'connection':'parse'),type:'sync',
      source:source.id,streak:source.errorStreak || 0,failures:source.failures.length,route:'sources' })
  }
  for (const item of subscriptions) {
    for (const anomaly of item.anomalies) {
      alerts.push({ id:'recurring/'+item.id+'/'+anomaly.period+'/'+anomaly.level,type:'recurring',level:anomaly.level,
        title:item.title,due:anomaly.due,count:anomaly.transactions.length,route:'recurring' })
    }
  }
  return alerts
}
