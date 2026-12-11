import { isDeepStrictEqual } from 'node:util'
import { accountView } from './accounts.js'
import { ledger, localDate } from './ledger.js'

export function auditReason(fields) {
  if (fields.categoryRules || fields.accountRules) return 'rule'
  if (fields.batchOperations) return 'batch'
  if (fields.importBatches) return 'csv'
  if (['manual','edits','accounts','accountAssignments','accountPairs','classifications','decisions','statementDecisions'].some(key=>Object.hasOwn(fields,key))) return 'manual'
}

function observations(state,today) {
  const view=ledger(state)
  const { assignments,accounts }=accountView(view,state,today)
  const accountNames=new Map(accounts.map(account=>[account.id,account.name]))
  const decisionsByEntry=new Map()
  for (const [pair,decision] of Object.entries(state.decisions || {})) {
    for (const id of pair.split('|')) {
      if (!decisionsByEntry.has(id)) decisionsByEntry.set(id,[])
      decisionsByEntry.get(id).push({ pair,decision })
    }
  }
  return view.transactions.map(entry=>{
    const { id,title,day,kind,amount,currency,category }=entry
    const assignment=assignments[id]
    const evidence=entry.evidence.map(({ entryId })=>entryId).sort()
    const decisions=[...new Map(evidence.flatMap(id=>decisionsByEntry.get(id) || []).map(item=>[item.pair,item])).values()]
      .sort((a,b)=>a.pair.localeCompare(b.pair))
    return {
      id,title,day,kind,amount,currency,category,evidence,
      decisions,
      account:assignment?{ ...assignment,name:accountNames.get(assignment.account) }:null,
      categoryRule:entry.correction?.category===undefined?entry.categoryRule?.id || null:null
    }
  })
}

export function appendAudit(before,after,reason,now=new Date()) {
  const today=localDate(now)
  const rows=[...observations(before,today).map(row=>({ row,side:'before' })),
    ...observations(after,today).map(row=>({ row,side:'after' }))]
  const byEvidence=new Map()
  for (const item of rows) {
    for (const id of item.row.evidence) {
      if (!byEvidence.has(id)) byEvidence.set(id,[])
      byEvidence.get(id).push(item)
    }
  }
  const seen=new Set()
  const events=[]
  for (const first of rows) {
    if (seen.has(first)) continue
    const cluster={ before:[],after:[] }
    const aliases=new Set()
    const queue=[first]
    seen.add(first)
    for (const item of queue) {
      cluster[item.side].push(item.row)
      for (const id of item.row.evidence) {
        if (aliases.has(id)) continue
        aliases.add(id)
        for (const related of byEvidence.get(id)) {
          if (seen.has(related)) continue
          seen.add(related)
          queue.push(related)
        }
      }
    }
    cluster.before.sort((a,b)=>a.id.localeCompare(b.id))
    cluster.after.sort((a,b)=>a.id.localeCompare(b.id))
    if (!isDeepStrictEqual(cluster.before,cluster.after)) events.push({ at:now.toISOString(),reason,aliases:[...aliases],...cluster })
  }
  return events.length?[...events,...(before.transactionAudit || [])].slice(0,1000):before.transactionAudit
}

export function transactionHistory(state,entry) {
  const ids=new Set(entry.evidence.map(item=>item.entryId))
  return (state.transactionAudit || []).filter(event=>event.aliases.some(id=>ids.has(id))).slice(0,50)
    .map(({ at,reason,before,after })=>({ at,reason,before,after }))
}
