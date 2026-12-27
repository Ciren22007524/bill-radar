import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createBackup, requireInput } from './finance.js'
import { localDate } from './ledger.js'
import { replaceFile } from './replace-file.js'
import { coverageKinds } from './source-config.js'

const backupName=/^(?:daily-\d{4}-\d{2}-\d{2}|manual-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[0-9a-f-]{36})$/

export function localBackups(directory,mode) {
  const folder=join(directory,'backups',mode)
  mkdirSync(folder,{ recursive:true,mode:0o700 })
  function ids() {
    return readdirSync(folder,{ withFileTypes:true }).filter(item=>item.isFile() && item.name.endsWith('.json'))
      .map(item=>item.name.slice(0,-5)).filter(id=>backupName.test(id)).sort().reverse()
  }
  const path=id=>join(folder,id+'.json')
  function list() {
    return ids().map(id=>{
      const { size,mtime }=statSync(path(id))
      return { id,kind:id.startsWith('daily-')?'daily':'manual',bytes:size,created:mtime.toISOString() }
    }).sort((a,b)=>b.created.localeCompare(a.created))
  }
  function read(id) {
    requireInput(typeof id==='string' && ids().includes(id),'找不到此備份版本')
    return readFileSync(path(id),'utf8')
  }
  function save(state,kind,now=new Date()) {
    const id=kind==='daily'?'daily-'+localDate(now):'manual-'+now.toISOString().replace(/[:.]/g,'-')+'-'+randomUUID()
    if (kind==='daily' && ids().includes(id)) return id
    const temp=join(folder,randomUUID()+'.tmp')
    writeFileSync(temp,JSON.stringify(createBackup(state,mode,now)),{ mode:0o600,flag:'wx' })
    replaceFile(temp,path(id))
    for (const [prefix,limit] of [['daily-',14],['manual-',10]]) {
      for (const old of ids().filter(key=>key.startsWith(prefix)).slice(limit)) unlinkSync(path(old))
    }
    return id
  }
  return { list,read,save }
}

export function sourceCoverage(state,bills,month) {
  const totals=new Map(state.sources.map(source=>[source.id,{
    source:source.id,enabled:source.enabled,coverage:source.coverage,coverageTypes:source.coverageTypes,
    lastSync:source.lastSync,error:source.error,received:0,failed:0,
    kinds:Object.fromEntries([...coverageKinds,'unclassified'].map(kind=>[kind,0])),
    bills:{ total:0,summaryOnly:0,withDetails:0,matched:0,backfilled:0,review:0,ignored:0 }
  }]))
  for (const record of Object.values(state.messages)) {
    const entry=totals.get(record.source)
    const received=new Date(record.received)
    if (!entry || !Number.isFinite(received.getTime()) || localDate(received).slice(0,7)!==month) continue
    entry.received++
    if (record.status==='error' || record.retryError || record.parsed?.bill?.detailIssue) entry.failed++
    const kinds=new Set(record.parsed?.transactions?.map(transaction=>transaction.kind))
    if (record.parsed?.bill) kinds.add('bill')
    for (const kind of kinds) if (Object.hasOwn(entry.kinds,kind)) entry.kinds[kind]++
  }
  for (const bill of bills) {
    const counts=totals.get(bill.source)?.bills
    if (!counts || bill.period!==month) continue
    counts.total++
    if (!bill.reconciliation) counts.summaryOnly++
    else {
      counts.withDetails++
      for (const row of bill.reconciliation.rows) counts[row.status]++
    }
  }
  return { month,sources:[...totals.values()] }
}
