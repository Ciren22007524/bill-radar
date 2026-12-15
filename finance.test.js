import assert from 'node:assert/strict'
import test from 'node:test'
import { ledger, putMessage } from './ledger.js'
import { billCalendar, budgetInput, categoryRuleInput, createBackup, exportCsv, mergeBackup, monthlyReports, paymentStatuses, recurringView, transactionInput } from './finance.js'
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

test('monthly budgets use net spending in the transaction month and keep currencies separate',()=>{
  const base={ currency:'TWD',category:'生活購物' }
  const entries=[
    { ...base, day:'2026-11-30',kind:'expense',amount:5000 },
    { ...base, day:'2026-12-08',kind:'expense',amount:12050 },
    { ...base, day:'2026-12-10',kind:'refund',amount:2000 },
    { ...base, day:'2026-12-10',kind:'transfer',amount:12050 },
    { ...base, day:'2026-12-10',kind:'income',amount:3000 },
    { ...base, day:'2026-12-08',kind:'expense',amount:8000,currency:'USD' }
  ]
  const budget=budgetInput({ month:'2026-12',currency:'TWD',category:'生活購物',limit:'100.50' },today)
  const view=monthlyReports(entries,{ [budget.key]:budget.limit })
  assert.deepEqual(view['2026-12/TWD'].budgets['生活購物'],{limit:10050,spent:10050,remaining:0})
  assert.equal(view['2026-12/TWD'].balance,-7050)
  assert.equal(view['2026-11/TWD'].expense,5000)
  assert.deepEqual(view['2026-12/USD'].budgets,{})
  assert.throws(()=>budgetInput({month:'2027-01',currency:'TWD',category:'生活購物',limit:'100'},today),/月份/)
  assert.throws(()=>budgetInput({month:'2026-12',currency:'JPY',category:'生活購物',limit:'100.50'},today),/精度/)
})

test('category rules use source evidence and order while manual categories and linked refunds retain precedence',()=>{
  const state=demo()
  const sourceIds=state.sources.map(item=>item.id)
  const date='2026-12-10T00:00:00Z'
  const build=(keyword,mode,source,category,priority,enabled=true)=>categoryRuleInput({ keyword,mode,source,category,priority,enabled },sourceIds,date)
  state.categoryRules={
    a:build('ｕｂｅｒ','exact','wallet','生活購物',10),
    b:build('uber','contains','','其他支出',20),
    c:build('無印良品','exact','bank','居家帳務',10),
    d:build('spotify','contains','','其他支出',10,false)
  }
  let view=ledger(state)
  const taxi=view.transactions.find(row=>row.title==='Uber')
  assert.equal(taxi.category,'生活購物')
  assert.equal(taxi.categoryRule.id,'a')
  assert.equal(view.transactions.find(row=>row.mail==='demo-refund').category,'居家帳務')
  assert.equal(view.transactions.find(row=>row.mail==='demo-music').category,'娛樂訂閱')
  state.edits={ [taxi.id]:{ fields:{ category:'交通出行' },updated:date } }
  view=ledger(state)
  assert.equal(view.transactions.find(row=>row.id===taxi.id).category,'交通出行')
  assert.equal(view.transactions.find(row=>row.id===taxi.id).correction.category,'生活購物')
  assert.throws(()=>build('','contains','','其他支出',10),/關鍵字/)
})

test('older backups can restore and new backups preserve budgets and rule settings',()=>{
  const state=demo()
  const id='rule-11111111-1111-4111-8111-111111111111'
  state.categoryRules={ [id]:categoryRuleInput({ keyword:'Uber',mode:'exact',source:'bank',category:'交通出行',priority:10,enabled:true },
    state.sources.map(source=>source.id),'2026-12-10T00:00:00Z') }
  const serialized=JSON.stringify(createBackup(state,'demo'))
  const bare={ sources:state.sources }
  const backup=JSON.parse(serialized)
  const { combined }=mergeBackup(bare,backup,'demo')
  assert.deepEqual(combined.budgets,state.budgets)
  assert.deepEqual(combined.categoryRules,state.categoryRules)
  delete backup.records.budgets
  delete backup.records.categoryRules
  assert.deepEqual(mergeBackup(bare,backup,'demo').combined.categoryRules,{})
  backup.records.budgets={ '2026-12/TWD/餐飲美食':-100 }
  assert.throws(()=>mergeBackup(bare,backup,'demo'),/無效/)
})
