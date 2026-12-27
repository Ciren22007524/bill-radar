import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { localBackups, sourceCoverage } from './recovery.js'

test('daily backups use Taipei dates, retain recent versions and keep credentials private', t=>{
  const directory=mkdtempSync(join(tmpdir(),'bill-radar-backup-'))
  t.after(()=>rmSync(directory,{ recursive:true,force:true }))
  const backups=localBackups(directory,'gmail')
  const state={ sources:[{ id:'bank' }],messages:{},session:{},refresh:'mock-token' }
  const boundary=new Date('2026-01-01T16:00:00Z')
  const first=backups.save(state,'daily',boundary)
  assert.equal(first,'daily-2026-01-02')
  assert.equal(backups.save(state,'daily',new Date('2026-01-02T15:59:00Z')),first)
  assert.equal(backups.list().length,1)
  const content=JSON.parse(backups.read(first))
  assert.equal(content.refresh,undefined)
  assert.equal(content.session,undefined)
  // Windows 沒有 POSIX 權限位元，無法驗證 0600
  if (process.platform !== 'win32') assert.equal(statSync(join(directory,'backups','gmail',first+'.json')).mode & 0o777,0o600)
  for (let day=1;day<=15;day++) {
    const now=new Date(Date.UTC(2026,1,day))
    backups.save(state,'daily',now)
    backups.save(state,'manual',now)
  }
  const versions=backups.list()
  assert.equal(versions.filter(item=>item.kind==='daily').length,14)
  assert.equal(versions.filter(item=>item.kind==='manual').length,10)
  assert.throws(()=>backups.read(first),/找不到/)
  assert.throws(()=>backups.read('../../gmail'),/找不到/)
})

test('coverage counts stored notifications by Taipei reception and statements by period', ()=>{
  const sources=[{ id:'bank',enabled:true,coverageTypes:['bill','expense'] },{ id:'wallet',enabled:false }]
  const messages={
    old:{ source:'bank',received:'2026-01-31T15:59:00Z',parsed:{ transactions:[{ kind:'income' }] } },
    notice:{ source:'bank',received:'2026-01-31T16:00:00Z',parsed:{ transactions:[{ kind:'expense' },{ kind:'expense' }] },retryError:'changed format' },
    statement:{ source:'bank',received:'2026-02-03T00:00:00Z',parsed:{ transactions:[],bill:{} } }
  }
  const bills=[
    { source:'bank',period:'2026-01',reconciliation:{ rows:[{ status:'matched' },{ status:'review' }] } },
    { source:'bank',period:'2026-02' }
  ]
  const january=sourceCoverage({ sources,messages },bills,'2026-01').sources[0]
  assert.equal(january.received,1)
  assert.equal(january.kinds.income,1)
  assert.equal(january.bills.matched,1)
  assert.equal(january.bills.review,1)
  const [february,wallet]=sourceCoverage({ sources,messages },bills,'2026-02').sources
  assert.equal(february.received,2)
  assert.equal(february.kinds.expense,1)
  assert.equal(february.kinds.bill,1)
  assert.equal(february.failed,1)
  assert.equal(february.bills.summaryOnly,1)
  assert.equal(wallet.received,0)
})
