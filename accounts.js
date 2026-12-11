import { createHash } from 'node:crypto'
import { dateValue, money, zones } from './ledger.js'
import { requireInput } from './finance.js'

export const accountTypes=['bank','cash','wallet']
const datePattern=/^\d{4}-\d{2}-\d{2}$/
export const monthPattern=/^[1-9]\d{3}-(0[1-9]|1[0-2])$/
const text=value=>typeof value==='string'?value.trim():''
const currencyValid=code=>typeof code==='string' && Object.hasOwn(zones,code)
const daysBetween=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86_400_000)
const dayPlus=(day,value)=>new Date(Date.parse(day)+86_400_000*value).toISOString().slice(0,10)

function inputDay(value) {
  try {
    if (typeof value==='string' && datePattern.test(value)) return dateValue(value).day
  } catch {}
  requireInput(false,'請確認日期有效')
}

function inputAmount(value,code,signed=false) {
  const string=text(value)
  try {
    const negative=signed && string.startsWith('-')
    return (negative?-1:1)*money(negative?string.slice(1):string,code)
  } catch { requireInput(false,'請輸入符合幣別精度的金額') }
}

export function accountInput(input,today) {
  const name=text(input.name)
  const type=input.type
  const currency=input.currency
  const opened=inputDay(input.opened)
  requireInput(name && name.length<=100 && accountTypes.includes(type) && currencyValid(currency) && opened<=today,'請確認帳戶名稱、類型、幣別與期初日期')
  const opening=inputAmount(input.opening,currency,true)
  let salary
  if (input.salaryDate || input.salaryAmount) {
    const day=inputDay(input.salaryDate)
    const amount=inputAmount(input.salaryAmount,currency)
    requireInput(day>=today && amount>0,'請輸入未來的預計入帳日期與正數金額')
    salary={ day,amount }
  }
  return { name,type,currency,opened,opening,...(salary?{ salary }:{}) }
}

export function balanceCheckInput(input,account,today) {
  requireInput(account,'找不到核對帳戶')
  const day=inputDay(input.day)
  const notes=text(input.notes)
  requireInput(day>=account.opened && day<=today && notes.length<=1000,'日期須在帳戶涵蓋期間內，備註最多 1000 字')
  return { day,observed:inputAmount(input.observed,account.currency,true),notes }
}

export function goalInput(input) {
  const title=text(input.title)
  const currency=input.currency
  requireInput(title && title.length<=100 && currencyValid(currency),'請確認目標名稱與幣別')
  const target=inputAmount(input.target,currency)
  const saved=inputAmount(input.saved,currency)
  requireInput(target>0,'目標金額必須大於零')
  const due=input.due?inputDay(input.due):''
  return { title,currency,target,saved,due }
}

export const entryAliases = entry=>[...new Set([entry.id,...entry.evidence.map(item=>item.entryId)])]
const naturalDirection=kind=>({ expense:'out',income:'in',refund:'in' })[kind]

export function assignmentFor(state,entry,input,today) {
  requireInput(entry && entry.kind!=='unclassified','請先確認交易類型或重新載入交易')
  if (!input.account) return undefined
  if (input.account==='skip') return { blocked:true }
  const account=Object.hasOwn(state.accounts || {},input.account) && state.accounts[input.account]
  requireInput(account && account.currency===entry.currency && entry.day>=account.opened && entry.day<=today,'帳戶幣別或期初日期與交易不相容')
  const direction=naturalDirection(entry.kind) || input.direction
  requireInput(['out','in'].includes(direction),'請選擇轉出或轉入')
  return { account:input.account,direction }
}

export function accountView(view,state,today) {
  const accounts=Object.entries(state.accounts || {}).map(([id,account])=>({ ...account,id,balance:account.opening,entries:0 }))
  const byId=new Map(accounts.map(account=>[account.id,account]))
  const assignments={}
  const suggestions={}
  const skipped=[]
  const byAlias=new Map()
  const transferEntries=[]
  const unassigned=[]
  for (const entry of view.transactions) {
    const aliases=entryAliases(entry)
    for (const id of aliases) byAlias.set(id,entry)
    const options=aliases.map(id=>state.accountAssignments?.[id]).filter(Boolean)
    let first=options[0]
    const manualConflict=options.some(option=>option.account!==first.account || option.direction!==first.direction || Boolean(option.blocked)!==Boolean(first.blocked))
    if (first?.blocked) skipped.push(entry.id)
    let byRule=false
    if (!first && entry.kind!=='unclassified') {
      const matches=Object.values(state.accountRules || {}).flatMap(rule=>{
        const target=byId.get(rule.account)
        const direction=naturalDirection(entry.kind) || (entry.kind==='transfer'?rule.transfer:'')
        if (!rule.enabled || !target || !direction || target.currency!==entry.currency || entry.day<target.opened ||
          !entry.evidence.some(item=>item.source!=='manual' && (!rule.source || item.source===rule.source) &&
            (!rule.template || item.templateId===rule.template) &&
            (!rule.card || (item.card || (item.entryId===entry.id?entry.card:''))===rule.card))) return []
        return [{ account:rule.account,direction }]
      })
      const distinct=[...new Map(matches.map(item=>[item.account+'/'+item.direction,item])).values()]
      if (distinct.length>1) suggestions[entry.id]=distinct
      else if (distinct.length===1) { [first]=distinct; byRule=true }
    }
    const account=first && !first.blocked && byId.get(first.account)
    const direction=naturalDirection(entry.kind) || first?.direction
    if (!account || manualConflict ||
        account.currency!==entry.currency || entry.day<account.opened || entry.day>today || !['in','out'].includes(direction)) {
      if (accounts.some(item=>item.currency===entry.currency && entry.day>=item.opened && entry.day<=today)) unassigned.push(entry.id)
      continue
    }
    assignments[entry.id]={ account:account.id,direction,...(byRule?{ method:'rule' }:{}) }
    account.entries++
    account.balance+=direction==='in'?entry.amount:-entry.amount
    if (entry.kind==='transfer') transferEntries.push({ ...entry,account:account.id,direction })
  }
  const compatible=(out,into)=>out && into && out.direction==='out' && into.direction==='in' && out.account!==into.account &&
    out.currency===into.currency && out.amount===into.amount && Math.abs(daysBetween(out.day,into.day))<=3
  const transfers=new Map(transferEntries.map(entry=>[entry.id,entry]))
  const used=new Set()
  const pairs=[]
  for (const [id,pair] of Object.entries(state.accountPairs || {})) {
    const out=transfers.get(byAlias.get(pair.out)?.id)
    const into=transfers.get(byAlias.get(pair.into)?.id)
    if (!compatible(out,into) || used.has(out.id) || used.has(into.id)) continue
    pairs.push({ id,out,into })
    used.add(out.id)
    used.add(into.id)
  }
  const pending=transferEntries.filter(entry=>!used.has(entry.id))
  const incoming=pending.filter(entry=>entry.direction==='in')
  const candidates=pending.filter(entry=>entry.direction==='out').flatMap(out=>{
    const matches=incoming.filter(into=>compatible(out,into))
    return matches.length?[{ out:out.id, into:matches.map(entry=>entry.id) }]:[]
  })
  const unassignedSet=new Set(unassigned)
  const checks=Object.entries(state.balanceChecks || {}).flatMap(([id,record])=>{
    const account=byId.get(record.account)
    if (!account || record.day<account.opened || record.day>today) return []
    let estimated=account.opening
    const candidates=[]
    for (const entry of view.transactions) {
      if (entry.day<account.opened || entry.day>record.day || entry.currency!==account.currency) continue
      const assignment=assignments[entry.id]
      if (assignment?.account===account.id) estimated+=assignment.direction==='in'?entry.amount:-entry.amount
      if (unassignedSet.has(entry.id)) candidates.push(entry.id)
    }
    return [{ ...record,id,estimated,difference:record.observed-estimated,candidates }]
  }).sort((a,b)=>b.day.localeCompare(a.day) || b.updated.localeCompare(a.updated))
  return { accounts,assignments,unassigned,pairs,pending,candidates,checks,suggestions,skipped }
}

export function closeView(view,accounts,saved={},today) {
  const periods={}
  const data={}
  const ensure=month=>data[month] ||= { entries:[], reviews:[], rows:[], transfers:[], unassigned:[], bills:[] }
  ensure(today.slice(0,7))
  for (const period of Object.keys(saved)) ensure(period)
  const unassigned=new Set(accounts.unassigned)
  const pending=new Set(accounts.pending.map(entry=>entry.id))
  const pairs=new Map(accounts.pairs.flatMap(pair=>[[pair.out.id,pair.into.id],[pair.into.id,pair.out.id]]))
  for (const entry of view.transactions) {
    const month=ensure(entry.day.slice(0,7))
    month.entries.push([entry.id,entry.day,entry.currency,entry.amount,entry.kind,entry.category,entry.title,accounts.assignments[entry.id] || null,pairs.get(entry.id) || null,
      ...(entry.split || entry.repayment?[entry.split?.parts || null,entry.repayment?.original || null]:[])])
    if (pending.has(entry.id)) month.transfers.push(entry.id)
    if (unassigned.has(entry.id)) month.unassigned.push(entry.id)
  }
  for (const item of view.review) ensure(item.entry.day.slice(0,7)).reviews.push([item.type,item.entry.id])
  for (const bill of view.bills) {
    const month=ensure(bill.period)
    month.rows.push([bill.key,bill.mail,bill.amount,bill.due,bill.reconciliation?.difference ?? null])
    if (bill.reconciliation?.difference) month.bills.push(bill.mail)
  }
  for (const check of accounts.checks || []) {
    const period=ensure(check.day.slice(0,7))
    const checks=period.balanceChecks ||= []
    checks.push([check.id,check.observed,check.estimated,check.notes])
  }
  for (const [period,month] of Object.entries(data)) {
    const digest=createHash('sha256').update(JSON.stringify(month)).digest('hex')
    const checks={
      classification:month.reviews.filter(([type])=>type==='classification').length,
      duplicate:month.reviews.filter(([type])=>type==='duplicate').length,
      statement:month.reviews.filter(([type])=>type==='statement').length,
      transfers:month.transfers.length,unassigned:month.unassigned.length,bills:month.bills.length,balanceChecks:(month.balanceChecks || []).filter(([,observed,estimated])=>observed!==estimated).length
    }
    const checkpoint=saved[period]
    periods[period]={ digest,checks, count:month.entries.length,
      state:checkpoint?(checkpoint.digest===digest?'closed':'changed'):'open',
      notes:checkpoint?.notes || '', closedAt:checkpoint?.closedAt || '' }
  }
  return periods
}

function scheduledDue(period,day) {
  const date=new Date(period+'-01T00:00:00Z')
  date.setUTCMonth(date.getUTCMonth()+1)
  const last=new Date(date)
  last.setUTCMonth(last.getUTCMonth()+1)
  last.setUTCDate(0)
  date.setUTCDate(Math.min(day,last.getUTCDate()))
  return date.toISOString().slice(0,10)
}

export function cashflowView(view,accounts,installments,goals = {},today,scheduled = { occurrences:[],forecast:[] }) {
  const until=dayPlus(today,90)
  const opening={}
  const events=[...scheduled.forecast]
  let omitted=0
  const push=(day,kind,title,currency,amount)=>{ if (day>=today && day<=until) events.push({ day,kind,title,currency,amount }) }
  for (const account of accounts.accounts) {
    opening[account.currency]=(opening[account.currency] || 0)+account.balance
    if (account.salary && !scheduled.occurrences.some(row=>row.kind==='income' && row.account===account.id && row.amount===account.salary.amount && row.day===account.salary.day) &&
      !view.transactions.some(entry=>entry.kind==='income' && !entry.repayment && entry.currency===account.currency &&
      entry.day===account.salary.day && entry.amount===account.salary.amount && accounts.assignments[entry.id]?.account===account.id)) {
      push(account.salary.day,'income',account.name+' 預計入帳',account.currency,account.salary.amount)
    }
  }
  const latest=new Map()
  for (const bill of view.bills) {
    const key=[bill.source,bill.card,bill.currency].join('/')
    if (latest.has(key)) continue
    latest.set(key,bill)
    if (bill.amount>0 && !['paid','no-due'].includes(bill.paymentStatus.state)) {
      push(bill.due<today?today:bill.due,'bill','信用卡 •••• '+bill.card+' · '+bill.period,bill.currency,-bill.amount)
    }
  }
  for (const plan of installments.plans.filter(item=>item.remaining)) {
    const matches=[...latest.values()].filter(bill=>bill.card===plan.card && bill.currency===plan.currency)
    const bill=matches.length===1?matches[0]:null
    const unclear=matches.length>1?matches:!plan.card?[...latest.values()].filter(item=>item.currency===plan.currency):[]
    for (const row of installments.forecast) {
      if (row.month<plan.next || row.month>plan.end || (bill && row.month<=bill.period)) continue
      const due=scheduledDue(row.month,bill?Number(bill.due.slice(8)):20)
      if (unclear.some(item=>row.month<=item.period)) {
        if (due>=today && due<=until) omitted++
        continue
      }
      push(due,'installment',plan.title,plan.currency,-plan.amount)
    }
  }
  events.sort((a,b)=>a.day.localeCompare(b.day) || b.amount-a.amount || a.title.localeCompare(b.title,'zh-Hant'))
  const balances={ ...opening }
  const projected=events.map(event=>{
    const code=event.currency
    if (Object.hasOwn(balances,code)) balances[code]+=event.amount
    return { ...event,balance:balances[code] ?? null }
  })
  const beforeIncome={}
  for (const [code,amount] of Object.entries(opening)) {
    const next=events.find(event=>event.currency===code && event.kind==='income')
    if (next) beforeIncome[code]={ day:next.day, balance:amount+events.filter(event=>event.currency===code && event.day<next.day)
      .reduce((sum,event)=>sum+event.amount,0) }
  }
  return { today,until,opening,balances,beforeIncome,omitted,events:projected,
    goals:Object.entries(goals).map(([id,goal])=>({ ...goal,id,remaining:Math.max(0,goal.target-goal.saved) })) }
}
