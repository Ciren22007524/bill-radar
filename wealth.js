import { accountView } from './accounts.js'
import { paymentStatuses, requireInput } from './finance.js'
import { dateValue, ledger, localDate, money, zones } from './ledger.js'
import { reportEffect } from './transaction-details.js'

const dayPattern=/^[1-9]\d{3}-\d{2}-\d{2}$/
const ratePattern=/^\d{1,9}(?:\.\d{1,10})?$/
const text = value => typeof value==='string'?value.trim():''
export const isCurrency = value => typeof value==='string' && Object.hasOwn(zones,value)
export function validDay(day) {
  if (typeof day!=='string' || !dayPattern.test(day)) return false
  try { return dateValue(day).day===day } catch { return false }
}
export const validRate = value => typeof value==='string' && ratePattern.test(value) && /[1-9]/.test(value)

export function rateInput(input,today) {
  const { from,to,day }=input
  const rate=text(input.rate)
  requireInput(isCurrency(from) && isCurrency(to) && from!==to && validDay(day) && day<=today && validRate(rate),
    '請選擇兩種不同幣別、有效匯率日期，並輸入最多 10 位小數的正數匯率')
  return { from,to,day,rate }
}

export function holdingInput(input,today) {
  const name=text(input.name)
  const { kind,currency,day }=input
  requireInput(name && name.length<=100 && ['asset','liability'].includes(kind) && isCurrency(currency) && validDay(day) && day<=today,
    '請確認名稱、資產或負債、幣別與估值日期')
  let amount
  try { amount=money(input.amount,currency) } catch { requireInput(false,'請輸入符合幣別精度的非負金額') }
  return { name,kind,currency,day,amount }
}

export function converter(rates={}) {
  const pairs=Map.groupBy(Object.entries(rates).map(([id,rate])=>({ id,...rate })),rate=>rate.from+'/'+rate.to)
  for (const rows of pairs.values()) rows.sort((a,b)=>b.day.localeCompare(a.day) || a.id.localeCompare(b.id))
  const quotes=new Map()
  return function convert(amount,from,to,day) {
    if (from===to || amount===0) return { amount,quote:null }
    const key=[from,to,day].join('/')
    if (!quotes.has(key)) {
      const direct=pairs.get(from+'/'+to)?.find(item=>item.day<=day)
      const inverse=pairs.get(to+'/'+from)?.find(item=>item.day<=day)
      const quote=direct && (!inverse || direct.day>=inverse.day)?direct:inverse
      quotes.set(key,quote?{ ...quote,inverse:quote===inverse }:null)
    }
    const quote=quotes.get(key)
    if (!quote) return { amount:null,quote:null }
    const [integer,fraction='']=quote.rate.split('.')
    const rateUnits=BigInt(integer+fraction)
    const scale=10n**BigInt(fraction.length)
    const numerator=BigInt(Math.abs(amount))*(quote.inverse?scale:rateUnits)*(10n**BigInt(zones[to]))
    const denominator=(quote.inverse?rateUnits:scale)*(10n**BigInt(zones[from]))
    const rounded=(numerator*2n+denominator)/(denominator*2n)
    if (rounded>BigInt(Number.MAX_SAFE_INTEGER)) return { amount:null,quote }
    return { amount:Number(rounded)*(amount<0?-1:1),quote }
  }
}

export function holdingsView(state) {
  const holdings=Object.entries(state.holdings || {}).map(([id,item])=>({ ...item,id,
    values:Object.entries(item.values).sort(([a],[b])=>b.localeCompare(a)).map(([day,amount])=>({ day,amount }))
  })).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'))
  const rates=Object.entries(state.exchangeRates || {}).map(([id,rate])=>({ ...rate,id })).sort((a,b)=>b.day.localeCompare(a.day))
  const snapshots=Object.entries(state.netWorthSnapshots || {}).map(([id,{ day,base,totals,rows,missing }])=>({ id,day,base,totals,missing,count:rows.length }))
    .sort((a,b)=>b.day.localeCompare(a.day) || a.base.localeCompare(b.base))
  return { holdings,rates,snapshots }
}

export function netWorth(state,day,base) {
  const messages=Object.fromEntries(Object.entries(state.messages).filter(([,item])=>localDate(new Date(item.received))<=day))
  const view=ledger({ ...state,messages })
  const flags=Object.fromEntries(Object.entries(state.billPayments || {}).filter(([,flag])=>flag.status!=='paid' || flag.date<=day))
  paymentStatuses(view.bills,messages,flags,day)
  const accounts=accountView(view,state,day)
  const values=accounts.accounts.filter(account=>account.opened<=day).map(account=>({
    name:account.name,currency:account.currency,amount:account.balance,type:'account',day
  }))
  for (const holding of holdingsView(state).holdings) {
    const value=holding.values.find(item=>item.day<=day)
    if (value) values.push({ name:holding.name,currency:holding.currency,amount:(holding.kind==='liability'?-1:1)*value.amount,type:holding.kind,day:value.day })
  }
  const cards=new Set()
  for (const bill of view.bills) {
    const id=[bill.source,bill.card,bill.currency].join('/')
    if (cards.has(id)) continue
    cards.add(id)
    if (bill.amount>0 && !['paid','no-due'].includes(bill.paymentStatus.state)) values.push({
      name:'信用卡 •••• '+bill.card+' · '+bill.period,currency:bill.currency,amount:-bill.amount,type:'card',day:localDate(new Date(messages[bill.mail].received))
    })
  }
  const convert=converter(state.exchangeRates)
  const rows=values.map(item=>{
    const conversion=convert(item.amount,item.currency,base,day)
    return { ...item,converted:conversion.amount,quote:conversion.quote }
  })
  const original={}
  const totals={ assets:0,liabilities:0,net:0 }
  const missing=[...new Set(rows.filter(item=>item.converted===null).map(item=>item.currency))]
  let overflow=false
  for (const item of rows) {
    original[item.currency]=(original[item.currency] || 0)+item.amount
    if (!Number.isSafeInteger(original[item.currency])) overflow=true
    if (item.converted===null) continue
    if (item.amount>=0) totals.assets+=item.converted
    else totals.liabilities-=item.converted
    if (![totals.assets,totals.liabilities].every(Number.isSafeInteger)) overflow=true
  }
  totals.net=totals.assets-totals.liabilities
  return { day,base,rows,original,missing,overflow,totals:missing.length || overflow?null:totals }
}

export function exchangeReport(transactions,rates,year,base) {
  const convert=converter(rates)
  const months=Array.from({ length:12 },(_,index)=>({
    month:year+'-'+String(index+1).padStart(2,'0'), income:0,expense:0,missing:0,count:0,overflow:false,net:0
  }))
  const usage=new Map()
  const absent=new Map()
  const originals={}
  const details=[]
  for (const entry of transactions) {
    if (!entry.day.startsWith(year+'-')) continue
    const effect=reportEffect(entry)
    if (!effect) continue
    const row=months[Number(entry.day.slice(5,7))-1]
    const raw=originals[entry.currency] ||= { income:0,expense:0 }
    row.count++
    raw.income+=effect.income
    raw.expense+=effect.expense
    const income=convert(effect.income,entry.currency,base,entry.day)
    const expense=convert(effect.expense,entry.currency,base,entry.day)
    if (entry.currency!==base) details.push({ id:entry.id,day:entry.day,title:entry.title,currency:entry.currency,
      amount:effect.income || effect.expense,basis:effect.income?'income':'expense',converted:effect.income?income.amount:expense.amount,quote:income.quote || expense.quote })
    if (income.amount===null || expense.amount===null) {
      row.missing++
      const key=entry.currency+'/'+entry.day
      const record=absent.get(key) || { currency:entry.currency,day:entry.day,count:0 }
      record.count++
      absent.set(key,record)
      continue
    }
    row.income+=income.amount
    row.expense+=expense.amount
    row.overflow ||= ![row.income,row.expense,row.income-row.expense].every(Number.isSafeInteger)
    const quote=income.quote || expense.quote
    if (quote) {
      const current=usage.get(quote.id) || { ...quote,count:0 }
      current.count++
      usage.set(quote.id,current)
    }
  }
  const totals={ income:0,expense:0,count:0,missing:0,overflow:false,net:0 }
  for (const row of months) {
    totals.income+=row.income
    totals.expense+=row.expense
    totals.count+=row.count
    totals.missing+=row.missing
    totals.overflow ||= row.overflow || ![totals.income,totals.expense,totals.income-totals.expense].every(Number.isSafeInteger)
    row.net=row.income-row.expense
  }
  totals.net=totals.income-totals.expense
  return { year,base,months,totals,originals,details,quotes:[...usage.values()].sort((a,b)=>b.day.localeCompare(a.day)),missing:[...absent.values()] }
}
