import { isDeepStrictEqual } from 'node:util'
import { accountView, assignmentFor, entryAliases } from './accounts.js'
import { requireInput } from './finance.js'
import { categories } from './ledger.js'

const localSources = new Set(['manual','csv'])
const limits = { selection:100,journal:40 }
const aliasesFor = entry => entryAliases(entry).toSorted()
const anchorFor = entry => ({ aliases:aliasesFor(entry),kind:entry.kind,currency:entry.currency,day:entry.day,amount:entry.amount })
const reportableKind = kind => ['expense','refund'].includes(kind)

export function applyBatch(state,view,input,today,now=new Date()) {
  const { ids,operation }=input
  requireInput(Array.isArray(ids) && ids.length>0 && ids.length<=limits.selection &&
    ids.every(id=>typeof id==='string') && new Set(ids).size===ids.length,'請選取 1 到 100 筆不同交易')
  requireInput(['category','account'].includes(operation),'請選擇批次分類或歸戶')
  if (operation==='category') requireInput(categories.includes(input.category),'請選擇有效的支出分類')
  const original=new Map(view.transactions.map(entry=>[entry.id,entry]))
  const entries=ids.map(id=>original.get(id))
  requireInput(entries.every(Boolean),'部分交易已變動，請重新選取')
  const accounts=operation==='account'?accountView(view,state,today):null
  const paired=new Set(accounts?.pairs.flatMap(pair=>[pair.out.id,pair.into.id]) || [])
  const fields={}
  const changes=[]
  const removedPairs=new Set()
  const anchors={}
  const update=(section,key,value)=>{
    const before=state[section]?.[key]
    if (isDeepStrictEqual(before,value)) return false
    fields[section] ||= { ...state[section] }
    if (value===undefined) delete fields[section][key]
    else fields[section][key]=value
    changes.push({ section,key,before:before ?? null,after:value ?? null })
    return true
  }
  for (const entry of entries) {
    const begin=changes.length
    const aliases=aliasesFor(entry)
    if (operation==='category') {
      requireInput(reportableKind(entry.kind),'批次分類只支援支出與退款')
      requireInput(!entry.split && !entry.repayment,'請從明細修改已拆分或已配對代墊還款的交易')
      if (entry.category===input.category) continue
      if (localSources.has(entry.source)) {
        update('manual',entry.id,{ ...state.manual[entry.id],category:input.category })
      } else {
        const latest=aliases.map(id=>state.edits?.[id]).filter(Boolean).sort((a,b)=>b.updated.localeCompare(a.updated))[0]
        for (const alias of aliases) if (alias!==entry.id) update('edits',alias,undefined)
        update('edits',entry.id,{ updated:now.toISOString(),fields:{ ...latest?.fields,category:input.category } })
      }
    } else {
      const next=assignmentFor(state,entry,input,today)
      const existing=accounts.assignments[entry.id]
      if ((!existing?.method && isDeepStrictEqual(existing,next) && aliases.every(id=>id===entry.id || !state.accountAssignments?.[id])) &&
          !(next===undefined && state.accountAssignments?.[entry.id]?.blocked)) continue
      requireInput(!paired.has(entry.id),'已有配對的轉帳請先解除配對')
      for (const [id,pair] of Object.entries(state.accountPairs || {})) {
        if (!removedPairs.has(id) && (aliases.includes(pair.out) || aliases.includes(pair.into))) {
          removedPairs.add(id)
          update('accountPairs',id,undefined)
        }
      }
      for (const alias of aliases) if (alias!==entry.id) update('accountAssignments',alias,undefined)
      update('accountAssignments',entry.id,next)
    }
    if (changes.length>begin) anchors[entry.id]=anchorFor(entry)
  }
  requireInput(changes.length,'所選交易已符合設定，沒有需要更新的資料')
  return { fields, record:{ operation, created:now.toISOString(), anchors, changes, undone:false } }
}

export function undoBatch(state,view,id) {
  const batch=Object.hasOwn(state.batchOperations || {},id) && state.batchOperations[id]
  requireInput(batch && !batch.undone,'找不到可撤銷的批次')
  const entries=new Map(view.transactions.map(entry=>[entry.id,entry]))
  const ids=Object.keys(batch.anchors)
  const stillSame=ids.every(key=>entries.has(key) && isDeepStrictEqual(anchorFor(entries.get(key)),batch.anchors[key]))
  requireInput(stillSame,'部分交易已重新配對或移除，無法安全撤銷')
  const aliases=new Set(Object.values(batch.anchors).flatMap(anchor=>anchor.aliases))
  if (batch.operation==='account') requireInput(!Object.values(state.accountPairs || {}).some(pair=>aliases.has(pair.out) || aliases.has(pair.into)),
    '部分交易已有轉帳配對，請先解除配對')
  requireInput(batch.changes.every(({ section,key,after })=>isDeepStrictEqual(state[section]?.[key] ?? null,after)),
    '部分交易已有後續修改，無法整批撤銷')
  const fields={}
  for (const { section,key,before } of batch.changes) {
    fields[section] ||= { ...state[section] }
    if (before===null) delete fields[section][key]
    else fields[section][key]=before
  }
  return { ...fields,batchOperations:{ ...state.batchOperations,[id]:{ ...batch,undone:true } } }
}

export function addBatchRecord(journal,id,record) {
  return Object.fromEntries([...Object.entries(journal || {}),[id,record]].slice(-limits.journal))
}
