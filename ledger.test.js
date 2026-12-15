import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ledger, parse, putMessage } from './ledger.js'

const stateForTest = () => ({ messages:{}, sources:[{ id:'bank',type:'bank' },{ id:'wallet',type:'wallet' }], decisions:{}, classifications:{}, statementDecisions:{} })
const record = (id, source, body) => ({ id, source, received:'2026-12-10T08:00:00.000Z', subject:'通知', body })
const msg = ({ type='消費', day='2026-11-30 22:00', amount=150, title='測試店', card='4829', category='餐飲美食', extra='' } = {}) =>
  `類型：${type}\n金額：${amount}\n日期：${day}\n幣別：TWD\n說明：${title}\n卡片末四碼：${card}\n分類：${category}\n${extra}`
const bill = details => '類型：帳單\n帳單期別：2026-11\n卡片末四碼：4829\n幣別：TWD\n應繳金額：1234.50\n繳款截止日：2026-12-18' + (details ? '\n明細：\n'+details : '')

test('mail upsert, common reference, and same-source purchases', () => {
  const state=stateForTest()
  const first=record('a','bank',msg({ extra:'參考號：a' }))
  putMessage(state,first)
  putMessage(state,first)
  putMessage(state,record('b','wallet',msg({ type:'付款',extra:'參考號：a' })))
  putMessage(state,record('c','bank',msg({ extra:'參考號：b' })))
  const output=ledger(state)
  assert.equal(Object.keys(state.messages).length,3)
  assert.equal(output.transactions.length,2)
  assert.equal(output.transactions.find(row=>row.id==='a:0').evidence.length,2)
  assert.equal(output.review.length,0)
})

test('ambiguous and incomplete candidates stay separate until confirmed', () => {
  const state=stateForTest()
  putMessage(state,record('a','wallet',msg({ card:'' })))
  putMessage(state,record('b','bank',msg()))
  putMessage(state,record('c','bank',msg()))
  let output=ledger(state)
  assert.equal(output.transactions.length,3)
  assert.equal(output.review[0].options.length,2)
  state.decisions['a:0|c:0']='merge'
  output=ledger(state)
  assert.equal(output.transactions.length,2)
  assert.equal(output.review.length,0)
  assert.equal(output.transactions.find(row=>row.evidence.length===2).evidence.some(item=>item.id==='c'),true)
})

test('transfers, income, unknown deposits, refunds, and valid dates', () => {
  const state=stateForTest()
  for (const [id,type,extra] of [['fund','儲值',''],['payment','繳信用卡費',''],['income','入帳','用途：薪轉'],['unknown','入帳',''],['shop','消費','參考號：shop']]) {
    putMessage(state,record(id,'bank',msg({ type,extra })))
  }
  putMessage(state,record('refund','bank',msg({ type:'退款',day:'2026-12-01 10:00',amount:'12.50',category:'其他支出',extra:'原交易參考號：shop' })))
  let { transactions, review }=ledger(state)
  assert.equal(transactions.filter(row=>row.kind==='transfer').length,2)
  assert.equal(transactions.filter(row=>row.kind==='income').length,1)
  assert.equal(review.filter(row=>row.type==='classification').length,1)
  const refund=transactions.find(row=>row.kind==='refund')
  assert.deepEqual([refund.originalId,refund.category,refund.amount,refund.day],['shop:0','餐飲美食',1250,'2026-12-01'])
  state.classifications['unknown:0']='income'
  assert.equal(ledger(state).review.length,0)
  assert.throws(()=>parse(msg({ day:'2026-02-30' })),/日期/)
})

test('bill periods preserve due dates, match known entries and backfill distinct lines', () => {
  const state=stateForTest()
  putMessage(state,record('shop','bank',msg({ extra:'參考號：shop' })))
  putMessage(state,record('statement','bank',bill()))
  let output=ledger(state)
  assert.deepEqual([output.bills[0].period,output.bills[0].due,output.bills[0].coverage,output.bills[0].amount],['2026-11','2026-12-18','total',123450])
  const details='2026-11-30 | 測試店 | 150 | 餐飲美食 | shop\n2026-11-29 | 另一家 | 200 | 生活購物 | item2'
  putMessage(state,record('statement','bank',bill(details)))
  output=ledger(state)
  assert.equal(output.bills[0].coverage,'details')
  assert.equal(output.transactions.length,2)
  assert.ok(output.transactions.find(row=>row.id==='shop:0').evidence.some(item=>item.statement))
  assert.ok(output.transactions.find(row=>row.id==='statement:1').evidence[0].statement)
})

test('parse failures stay attached to their source and the original ID is retryable', () => {
  const state=stateForTest()
  const first=putMessage(state,record('broken','bank','格式變更'))
  assert.equal(first.status,'error')
  assert.equal(first.source,'bank')
  assert.equal(ledger(state).transactions.length,0)
  assert.equal(putMessage(state,first,()=>parse(msg())).status,'ok')
  assert.equal(Object.keys(state.messages).length,1)
  assert.equal(ledger(state).transactions.length,1)
})

test('a statement links exact references and preserves identical independent statement lines', () => {
  const state=stateForTest()
  putMessage(state,record('first','bank',msg({ extra:'參考號：first' })))
  putMessage(state,record('second','bank',msg({ extra:'參考號：second' })))
  const details='2026-11-30 | 測試店 | 150 | 餐飲美食 | first\n2026-11-29 | 漏記店 | 200\n2026-11-29 | 漏記店 | 200'
  putMessage(state,record('statement','bank',bill(details)))
  const output=ledger(state)
  assert.equal(output.transactions.length,4)
  assert.equal(output.transactions.find(row=>row.id==='first:0').evidence.length,2)
  assert.equal(output.review.length,0)
})
