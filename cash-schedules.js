import { money } from './ledger.js'
import { monthPattern } from './accounts.js'
import { requireInput } from './finance.js'

const dayShift=(day,offset)=>new Date(Date.parse(day)+offset*86_400_000).toISOString().slice(0,10)
function scheduledDate(month,day) {
  const next=new Date(month+'-01T00:00:00Z')
  next.setUTCMonth(next.getUTCMonth()+1)
  next.setUTCDate(0)
  return month+'-'+String(Math.min(day,next.getUTCDate())).padStart(2,'0')
}

export function scheduleInput(input,account) {
  const name=typeof input.name==='string'?input.name.trim():''
  const { kind,start }=input
  const end=input.end || ''
  const day=Number(input.day)
  requireInput(account && name && name.length<=100 && ['income','expense'].includes(kind) &&
    typeof start==='string' && monthPattern.test(start) && (!end || typeof end==='string' && monthPattern.test(end) && end>=start) &&
    Number.isInteger(day) && day>=1 && day<=31,'請確認帳戶、名稱、日期、收付方向與起訖月份')
  let amount
  try { amount=money(input.amount,account.currency) } catch { requireInput(false,'請輸入符合帳戶幣別精度的每月金額') }
  requireInput(amount>0,'每月金額必須大於零')
  return { name,kind,start,end,day,amount,account:input.account }
}

export function scheduledCashflow(state,view,accounts,today) {
  const until=dayShift(today,90)
  const from=dayShift(today,-7)
  const months=[]
  const cursor=new Date(from.slice(0,7)+'-01T00:00:00Z')
  while (cursor.toISOString().slice(0,7)<=until.slice(0,7)) {
    months.push(cursor.toISOString().slice(0,7))
    cursor.setUTCMonth(cursor.getUTCMonth()+1)
  }
  const accountMap=new Map(accounts.accounts.map(item=>[item.id,item]))
  const transactions=new Map(view.transactions.map(entry=>[entry.id,entry]))
  const aliases=new Map(view.transactions.flatMap(entry=>entry.evidence.map(item=>[item.entryId,entry.id])))
  const scheduleLinks=state.scheduleLinks || {}
  const used=new Set(Object.values(scheduleLinks).map(id=>aliases.get(id) || id))
  const schedules=Object.entries(state.cashSchedules || {}).map(([id,schedule])=>({ ...schedule,id,currency:accountMap.get(schedule.account)?.currency }))
  const claimed=new Set()
  const occurrences=[]
  const forecast=[]
  for (const item of schedules) {
    const account=accountMap.get(item.account)
    if (!account) continue
    const history=Object.keys(scheduleLinks).filter(key=>key.startsWith(item.id+'/')).map(key=>key.split('/')[1])
    for (const month of [...new Set([...months,...history])].sort()) {
      if (month<item.start || (item.end && month>item.end)) continue
      const day=scheduledDate(month,item.day)
      const id=item.id+'/'+month
      const link=scheduleLinks[id]
      if ((!link && day<from) || day>until || (day<account.opened && !link)) continue
      const actual=transactions.get(aliases.get(link) || link)
      const accepts=entry=>day>=account.opened && entry && !entry.repayment && entry.kind===item.kind && entry.currency===account.currency &&
        accounts.assignments[entry.id]?.account===item.account && entry.day>=dayShift(day,-7) && entry.day<=dayShift(day,7) && entry.day<=today
      const linked=accepts(actual) && !claimed.has(actual.id)?actual.id:''
      if (linked) claimed.add(linked)
      const possible=linked || link?[]:view.transactions.filter(entry=>accepts(entry) && !used.has(entry.id) && entry.amount===item.amount).map(entry=>entry.id)
      occurrences.push({ id,schedule:item.id,account:item.account,kind:item.kind,day,month,amount:item.amount,currency:account.currency,linked,stale:Boolean(link && !linked),possible })
      if (!linked && day>=today) forecast.push({
        day,kind:item.kind==='income'?'income':'scheduled-expense', title:item.name, currency:account.currency,
        amount:item.kind==='income'?item.amount:-item.amount,account:item.account,schedule:item.id
      })
    }
  }
  return { schedules,occurrences:occurrences.sort((a,b)=>Number(a.day<from)-Number(b.day<from) || a.day.localeCompare(b.day) || a.id.localeCompare(b.id)),forecast }
}
