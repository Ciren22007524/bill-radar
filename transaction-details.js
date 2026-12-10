const own = (value,key) => value && Object.hasOwn(value,key)
export const detailAliases = entry => [...new Set([entry.id,...(entry.evidence || []).map(item=>item.entryId).filter(Boolean)])]
const lookupRecord = (records,entry) => detailAliases(entry).map(id=>records?.[id]).filter(Boolean)
  .sort((a,b)=>b.updated.localeCompare(a.updated))[0]
const taxableSplit = kind => ['expense','refund'].includes(kind)
const recordMatches = (record,entry) => record && record.currency===entry.currency && record.amount===entry.amount
const spendParts = entry => entry.split?.parts || [{ category:entry.category,amount:entry.amount }]

export function apportion(amount,parts) {
  const big=BigInt(amount)
  const total=parts.reduce((sum,part)=>sum+BigInt(part.amount),0n)
  const rows=parts.map((part,index)=>{
    const weight=big*BigInt(part.amount)
    return { category:part.category,amount:Number(weight/total),remainder:weight%total,index }
  })
  let pennies=amount-rows.reduce((sum,row)=>sum+row.amount,0)
  const order=rows.slice().sort((a,b)=>a.remainder===b.remainder?a.index-b.index:a.remainder>b.remainder?-1:1)
  for (const row of order) if (pennies>0) { row.amount++; pennies-- }
  return rows.filter(row=>row.amount>0).map(({ category,amount })=>({ category,amount }))
}

export function decorateTransactions(transactions,state) {
  const entries=new Map(transactions.flatMap(entry=>detailAliases(entry).map(id=>[id,entry])))
  const projectsState=state.projects || {}
  const advances=[]
  const byAdvance=new Map()
  for (const entry of transactions) {
    const split=lookupRecord(state.splits,entry)
    if (split) {
      if (taxableSplit(entry.kind) && recordMatches(split,entry)) entry.split={ parts:split.parts }
      else { entry.splitStale=true; entry.splitDraft=split.parts }
    }
    const metadata=lookupRecord(state.transactionLabels,entry)
    if (metadata) {
      entry.labelsSet=true
      if (metadata.project && own(projectsState,metadata.project)) entry.project=metadata.project
      if (metadata.tags.length) entry.tags=metadata.tags
    }
    const advance=lookupRecord(state.advances,entry)
    if (!advance) continue
    const subtotal=advance.shares.reduce((sum,item)=>sum+item.amount,0)
    const valid=entry.kind==='expense' && recordMatches(advance,entry)
    const people=advance.shares.map(item=>({ ...item,received:0,remaining:item.amount,transactions:[] }))
    const summary={ entry:entry.id, title:entry.title, day:entry.day, currency:entry.currency, amount:entry.amount,
      ownAmount:valid?entry.amount-subtotal:null, people, total:subtotal, received:0, remaining:subtotal, invalid:!valid, staleLinks:[] }
    for (const id of detailAliases(entry)) byAdvance.set(id,summary)
    advances.push(summary)
  }
  for (const entry of transactions) {
    if (entry.kind!=='refund' || !entry.originalId) continue
    const original=entries.get(entry.originalId)
    if (!entry.split && !own(entry.correction,'category') && original?.split && original.currency===entry.currency) {
      entry.split={ inherited:true,parts:apportion(entry.amount,original.split.parts) }
    }
    if (!entry.labelsSet && original?.project) entry.project=original.project
  }
  const links=Object.entries(state.repayments || {}).map(([id,link])=>({ id,link,deposit:entries.get(id) }))
  links.sort((a,b)=>(a.deposit?.day || '').localeCompare(b.deposit?.day || '') || a.id.localeCompare(b.id))
  const used=new Set()
  const availableByAdvance=new Map()
  for (const { id,link,deposit } of links) {
    const advance=byAdvance.get(link.original)
    if (!advance) continue
    const person=advance.people.find(item=>item.id===link.person)
    const valid=deposit && !advance.invalid && !used.has(deposit.id) && ['income','unclassified'].includes(deposit.kind) &&
      deposit.currency===advance.currency && deposit.day>=advance.day && recordMatches(link,deposit) &&
      person && deposit.amount<=person.remaining
    if (!valid) { advance.staleLinks.push({ id,title:deposit?.title || '來源交易已移除' }); continue }
    used.add(deposit.id)
    person.received+=deposit.amount
    person.remaining-=deposit.amount
    advance.received+=deposit.amount
    advance.remaining-=deposit.amount
    person.transactions.push({ id:deposit.id,linkId:id,day:deposit.day,amount:deposit.amount,title:deposit.title })
    const original=entries.get(advance.entry)
    const available=availableByAdvance.get(original.id) || spendParts(original)
    const parts=apportion(deposit.amount,available)
    const disbursed=new Map(parts.map(row=>[row.category,row.amount]))
    availableByAdvance.set(original.id,available.map(row=>({ ...row,amount:row.amount-(disbursed.get(row.category) || 0) })).filter(row=>row.amount))
    deposit.repayment={ original:original.id,person:person.name,parts }
    deposit.kind='income'
    if (!deposit.labelsSet && original.project) deposit.project=original.project
  }
  return advances
}

export function reportEffect(entry) {
  if (entry.repayment) return { income:0,expense:-entry.amount,spending:entry.repayment.parts.map(({ category,amount })=>({ category,amount:-amount })) }
  if (entry.kind==='income') return { income:entry.amount,expense:0,spending:[] }
  if (!taxableSplit(entry.kind)) return null
  const sign=entry.kind==='refund'?-1:1
  return { income:0,expense:sign*entry.amount,spending:spendParts(entry).map(({ category,amount })=>({ category,amount:sign*amount })) }
}

export function projectSummary(projects={},transactions=[]) {
  const members=Map.groupBy(transactions.filter(entry=>entry.project),entry=>entry.project)
  return Object.entries(projects).map(([id,project])=>{
    const rows=members.get(id) || []
    const totals={}
    for (const row of rows) {
      const effect=reportEffect(row)
      if (!effect) continue
      const sum=totals[row.currency] ||= { income:0,expense:0 }
      sum.income+=effect.income
      sum.expense+=effect.expense
    }
    return { ...project,id,count:rows.length,totals }
  }).sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'))
}
