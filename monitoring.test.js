import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recurringView } from './finance.js'
import { ledger, putMessage } from './ledger.js'
import { addScan, scanCoverage } from './sync-coverage.js'
import { appendAudit, transactionHistory } from './transaction-audit.js'
import { financeAlerts } from './workspace-finance.js'

test('partial scans join at exact Taipei boundaries without covering skipped dates', ()=>{
  const stamp=value=>Date.parse(value+'+08:00')
  let scans=addScan({},'bank','a',{ from:stamp('2026-12-01T00:00:00'),until:stamp('2026-12-01T12:00:00') })
  scans=addScan(scans,'bank','a',{ from:stamp('2026-12-01T12:00:00'),until:stamp('2026-12-02T12:00:00') })
  scans=addScan(scans,'bank','a',{ from:stamp('2026-12-04T00:00:00'),until:stamp('2026-12-05T00:00:00') })
  const coverage=scanCoverage(scans,'bank','a','2026-12','2026-12-06')
  assert.deepEqual(coverage.days,{ scanned:2,partial:1,unscanned:2 })
  assert.deepEqual(coverage.gaps,[{ from:'2026-12-02',to:'2026-12-03' },{ from:'2026-12-05',to:'2026-12-05' }])
  assert.equal(scanCoverage(scans,'bank','b','2026-12','2026-12-06').rulesChanged,true)
  assert.equal(scanCoverage(scans,'bank','b','2026-12','2026-12-06').days.scanned,0)
})

test('duplicate audit follows evidence after regrouping and records explicit separation', ()=>{
  const now=new Date('2026-12-15T00:00:00Z')
  const original={ sources:[{ id:'bank',type:'bank' },{ id:'wallet',type:'wallet' }],messages:{} }
  const record=(id,source,reference)=>putMessage(original,{
    id,source,subject:'消費通知',received:now.toISOString(),
    body:'類型：消費\n日期：2026-12-14 08:30\n店家：測試店\n金額：100\n幣別：TWD\n卡片末四碼：1234'+
      (reference?'\n交易參考號：'+reference:'')
  })
  record('gmail-b','bank','')
  record('gmail-w','wallet','')
  const pair='gmail-b:0|gmail-w:0'
  const separated={ ...original,decisions:{ [pair]:'separate' } }
  separated.transactionAudit=appendAudit(original,separated,'review',now)
  assert.ok(separated.transactionAudit.length)
  const paired={ ...separated,decisions:{ [pair]:'merge' } }
  paired.transactionAudit=appendAudit(separated,paired,'review',now)
  const view=ledger(paired).transactions
  assert.equal(view.length,1)
  const events=transactionHistory(paired,view[0])
  assert.equal(events[0].before.length,2)
  assert.equal(events[0].after[0].evidence.length,2)
  assert.ok(events.slice(1).some(event=>event.after[0].decisions[0].decision==='separate'))
  assert.equal(appendAudit(paired,paired,'replay',now),paired.transactionAudit)
})

test('recurring alerts allow grace, keep currencies separate and check across month ends', ()=>{
  const tracked={
    monthly:{ title:'測試影音',amount:100,currency:'TWD',day:31,monitorFrom:'2026-10-01' },
    waiting:{ title:'新服務',amount:200,currency:'TWD',day:2,monitorFrom:'2026-12-05' },
    uncertain:{ title:'未核對費用',amount:200,currency:'TWD',day:2,monitorFrom:'2026-12-01' }
  }
  const purchase=(day,overrides={})=>({ id:day,day,title:'測試影音',amount:100,kind:'expense',currency:'TWD',...overrides })
  const transactions=[purchase('2026-12-03',{ title:'未核對費用',flagged:true }),purchase('2026-12-02'),
    purchase('2026-12-01',{ currency:'USD' }),purchase('2026-11-29')]
  const { subscriptions }=recurringView(transactions,tracked,'2026-12-06')
  const monthly=subscriptions.find(item=>item.id==='monthly')
  assert.deepEqual(monthly.anomalies.map(item=>[item.due,item.level]),[['2026-11-30','multiple']])
  assert.equal(monthly.anomalies[0].transactions.length,2)
  assert.ok(subscriptions.filter(item=>item.id!=='monthly').every(item=>!item.anomalies.length))
  assert.equal(recurringView([],tracked,'2026-12-03').subscriptions.find(item=>item.id==='monthly').anomalies.length,0)
  const missed=recurringView([],tracked,'2026-12-04').subscriptions
  assert.equal(missed.find(item=>item.id==='monthly').anomalies[0].level,'missing')
  assert.ok(financeAlerts({ reports:{},sources:[],bills:[],today:'2026-12-04',subscriptions:missed })
    .some(item=>item.id==='recurring/monthly/2026-11/missing'))
})
