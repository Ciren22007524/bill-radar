import assert from 'node:assert/strict'
import test from 'node:test'
import { ledger, putMessage } from './ledger.js'
import { billCalendar, createBackup, exportCsv, mergeBackup, paymentStatuses, recurringView, transactionInput } from './finance.js'
import { demoSources, seedDemo } from './demo.js'

const today='2026-12-10'
const demo=()=>{
  const state={ messages:{}, sources:demoSources.map(item=>({...item})) }
  seedDemo(state,new Date(today+'T04:00:00Z'))
  return state
}

test('recognizable payment notices match one statement and honor manual settings',()=>{
  const state=demo()
  const { bills }=ledger(state)
  paymentStatuses(bills,state.messages,{},today)
  assert.equal(bills[0].paymentStatus.state,'pending')
  assert.equal(bills[1].paymentStatus.method,'notice')
  assert.equal(ledger(state).transactions.find(entry=>entry.mail==='demo-payment').kind,'transfer')
  const copy={ ...state.messages['demo-payment'],id:'demo-another-payment' }
  putMessage(state,copy)
  paymentStatuses(bills,state.messages,{},today)
  assert.equal(bills[1].paymentStatus.noticeCandidates,2)
  assert.equal(bills[1].paymentStatus.state,'overdue')
  paymentStatuses(bills,state.messages,{ [bills[1].key]:{ status:'paid', date:today } },today)
  assert.equal(bills[1].paymentStatus.method,'manual')
  const calendar=billCalendar(bills[0],'測試卡',new Date('2026-12-10T00:00:00Z'))
  assert.match(calendar,/DTSTART:20261218T010000Z/)
  assert.match(calendar,/TRIGGER:-P3D/)
  assert.match(calendar,/TRIGGER:-P1D/)
})

test('manual entries and corrections preserve evidence and itemized reconciliation',()=>{
  const state=demo()
  const id='manual-11111111-1111-4111-8111-111111111111'
  state.manual={ [id]:transactionInput({ title:'現金',kind:'expense',amount:'22.05',day:today,category:'餐飲美食',currency:'TWD' },today) }
  state.edits={ 'demo-coffee:0':{ fields:{ category:'其他支出' },updated:'2026-12-10T00:00:00Z' } }
  let view=ledger(state)
  assert.equal(view.transactions.find(entry=>entry.id===id).amount,2205)
  const edited=view.transactions.find(entry=>entry.id==='demo-coffee:0')
  assert.deepEqual([edited.category,edited.correction.category,edited.evidence[0].id],['其他支出','餐飲美食','demo-coffee'])
  seedDemo(state,new Date(today+'T04:05:00Z'))
  view=ledger(state)
  assert.equal(view.transactions.find(entry=>entry.id==='demo-coffee:0').category,'其他支出')
  const detail=view.bills[0].reconciliation
  assert.equal(detail.difference,91100)
  assert.equal(detail.rows.find(row=>row.type==='手續費').status,'backfilled')
  assert.equal(detail.rows.find(row=>row.title==='Spotify Premium').status,'matched')
  assert.ok(detail.unmatched.some(row=>row.title==='路易莎咖啡'))
})

test('fixed expenses show the next monthly date and changes from last month',()=>{
  const state=demo()
  const { transactions }=ledger(state)
  assert.ok(recurringView(transactions,{},today).suggestions.some(row=>row.title==='Spotify Premium'))
  const { subscriptions } = recurringView(transactions,{
    stream:{ title:'Spotify Premium', day:8, currency:'TWD', amount:15900 },
    rent:{ title:'租金',day:31,currency:'TWD',amount:1800000 }
  },'2027-02-09')
  assert.equal(subscriptions.find(row=>row.id==='rent').next,'2027-02-28')
  assert.equal(subscriptions.find(row=>row.id==='stream').change,2000)
})

test('exports handle spreadsheet formulas and merge restores retain existing records without credentials',()=>{
  const state=demo()
  state.refresh='test-token'
  state.session={ value:'test-session' }
  const id='manual-11111111-1111-4111-8111-111111111111'
  state.manual={ [id]:transactionInput({title:'=SUM(1)',kind:'expense',amount:'250',day:today,category:'其他支出',currency:'TWD'},today) }
  const serialized=JSON.stringify(createBackup(state,'demo'))
  assert.ok(!serialized.includes('test-token') && !serialized.includes('test-session'))
  const csv=exportCsv(ledger(state).transactions,state.sources,{month:'2026-12',currency:'TWD'})
  assert.ok(csv.includes('"\'=SUM(1)"'))
  assert.match(csv,/2026-12-04.*社區管理費/)
  assert.doesNotMatch(csv,/國外交易手續費/)
  const empty={ messages:{}, sources:state.sources }
  const backup=JSON.parse(serialized)
  const restored=mergeBackup(empty,backup,'demo')
  assert.equal(restored.combined.manual[id].title,'=SUM(1)')
  assert.equal(mergeBackup(state,backup,'demo').added,0)
  assert.throws(()=>mergeBackup(state,backup,'gmail'),/模式不符/)
  backup.records.manual[id].amount='not an amount'
  assert.throws(()=>mergeBackup(state,backup,'demo'),/無效/)
})
