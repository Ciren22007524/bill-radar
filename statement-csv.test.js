import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBackup, mergeBackup } from './finance.js'
import { ledger, parse } from './ledger.js'
import { ingestMessage } from './sync-workspace.js'

test('CSV statement rows keep IDs through reordering, loss and attachment failures', ()=>{
  const state={ messages:{},sources:[{ id:'bank' }] }
  const now=new Date('2026-12-16T08:00:00Z')
  const fixture={ id:'gmail-statement',source:'bank',subject:'電子帳單',received:now.toISOString(),
    body:'類型：帳單\n帳單期別：2026-12\n卡片末四碼：4829\n幣別：TWD\n應繳金額：55\n繳款截止日：2027-01-03' }
  const header='date,description,type,amount,currency,card,reference\n'
  const first='2026-12-14,測試店,expense,60,TWD,4829,a1'
  const second='2026-12-13,退款,refund,5,TWD,4829,b1'
  const ingest=(...rows)=>ingestMessage(state,{ ...fixture,attachment:{ text:header+rows.join('\n') } },parse,now)
  assert.equal(ingest(first,second),'added')
  const before=Object.fromEntries(ledger(state).transactions.map(row=>[row.title,row.id]))
  assert.equal(ingest(second,first),'updated')
  assert.deepEqual(Object.fromEntries(ledger(state).transactions.map(row=>[row.title,row.id])),before)
  assert.equal(ingest(second,first),'unchanged')
  assert.equal(ingest(second,first.replace('4829','9999')),'updated')
  let [bill]=ledger(state).bills
  assert.match(bill.detailIssue,/卡片與帳單不同/)
  assert.equal(bill.amount,5500)
  assert.equal(bill.coverage,'details')
  assert.equal(bill.reconciliation.rows.length,2)
  assert.equal(ingest(second),'updated')
  const third=first.replace('a1','a2')
  assert.equal(ingest(third,second),'updated')
  assert.notEqual(ledger(state).transactions.find(row=>row.title==='測試店').id,before['測試店'])
  assert.equal(ledger(state).transactions.find(row=>row.title==='退款').id,before['退款'])
  const restored=mergeBackup({ messages:{},sources:state.sources },createBackup(state,'gmail'),'gmail').combined
  assert.deepEqual(restored.messages,state.messages)
  assert.equal(ingestMessage(state,{ ...fixture,id:'gmail-unreadable',attachment:{ issue:'附件無法讀取' } },parse,now),'added')
  ;[bill]=ledger({ ...state,messages:{ 'gmail-unreadable':state.messages['gmail-unreadable'] } }).bills
  assert.equal(bill.coverage,'total')
  assert.equal(bill.due,'2027-01-03')
  assert.equal(bill.detailIssue,'附件無法讀取')
})
