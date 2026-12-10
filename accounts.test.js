import assert from 'node:assert/strict'
import test from 'node:test'
import { accountInput, accountView, cashflowView, closeView, goalInput } from './accounts.js'
import { monthlyReports } from './finance.js'
import { csvMappingInput, describeCsv, installmentsView, previewCsv } from './workspace-finance.js'

const today='2026-12-10'
const record=(id,kind,day,amount,evidenceId=id)=>({
  id,kind,day,amount,currency:'TWD',category:'其他支出',title:id,evidence:[{ entryId:evidenceId }]
})
const accounts={
  bank:accountInput({name:'銀行',type:'bank',currency:'TWD',opened:'2026-12-01',opening:'10000'},today),
  wallet:accountInput({name:'錢包',type:'wallet',currency:'TWD',opened:'2026-12-01',opening:'-25.50'},today)
}

test('account estimates use valid assignments and transfer pairing does not change income or expense',()=>{
  const other=record('fee','expense','2026-12-08',350)
  const view={
    transactions:[record('out','transfer','2026-12-07',15000,'old-out'),record('into','transfer','2026-12-09',15000),
      record('pre-start','income','2026-11-30',80000),other,record('unassigned','expense','2026-12-09',5030)],review:[],bills:[]
  }
  const state={accounts,accountAssignments:{ 'old-out':{account:'bank',direction:'out'},into:{account:'wallet',direction:'in'},
    'pre-start':{account:'bank',direction:'in'},fee:{account:'wallet',direction:'in'} }}
  const before=accountView(view,state,today)
  assert.deepEqual(before.candidates,[{out:'out',into:['into']}])
  assert.deepEqual(before.unassigned,['unassigned'])
  const paired=accountView(view,{...state,accountPairs:{pair:{out:'old-out',into:'into'}}},today)
  assert.equal(paired.pairs.length,1)
  assert.deepEqual(paired.pending,[])
  assert.equal(paired.accounts.find(item=>item.id==='bank').balance,985000)
  assert.equal(paired.accounts.find(item=>item.id==='wallet').balance,12100)
  assert.deepEqual(paired.accounts,before.accounts)
  assert.equal(monthlyReports(view.transactions)['2026-12/TWD'].expense,5380)
})

test('monthly close checkpoint reopens on financial edits and resolved reviews',()=>{
  const buy=record('buy','expense','2026-12-04',3600)
  const view={ transactions:[buy],review:[{type:'duplicate',entry:buy}],bills:[] }
  const initial=closeView(view,accountView(view,{accounts},today),{},today)['2026-12']
  assert.equal(initial.checks.duplicate,1)
  assert.equal(initial.checks.unassigned,1)
  const saved={'2026-12':{digest:initial.digest,notes:'已檢查',closedAt:'2026-12-10T02:00:00Z'}}
  assert.equal(closeView(view,accountView(view,{accounts},today),saved,today)['2026-12'].state,'closed')
  const next={...view,review:[]}
  const changed=closeView(next,accountView(next,{accounts},today),saved,today)['2026-12']
  assert.deepEqual([changed.state,changed.notes,changed.checks.duplicate],['changed','已檢查',0])
})

test('cashflow excludes a prior balance already represented by a newer bill and already posted income',()=>{
  const plan=installmentsView({ laptop:{title:'筆電',card:'1122',currency:'TWD',start:'2026-11',periods:4,amount:20000} },today)
  const latest={source:'bank',card:'1122',currency:'TWD',period:'2026-12',due:'2027-01-15',amount:80000,paymentStatus:{state:'pending'}}
  const previous={...latest,period:'2026-11',due:'2026-12-15',amount:30000}
  const income=record('income','income',today,500000)
  const view={transactions:[income],bills:[latest,previous],review:[]}
  const state={accounts:{...accounts,bank:{...accounts.bank,salary:{day:today,amount:income.amount}}},accountAssignments:{income:{account:'bank',direction:'in'}}}
  const result=cashflowView(view,accountView(view,state,today),plan,{emergency:goalInput({title:'備用金',currency:'TWD',target:'1000',saved:'35'})},today)
  assert.deepEqual(result.events.map(item=>[item.kind,item.day,item.amount]),[
    ['bill','2027-01-15',-80000],['installment','2027-02-15',-20000]
  ])
  assert.equal(result.goals[0].remaining,96500)
  const future={...state,accounts:{...state.accounts,bank:{...state.accounts.bank,salary:{day:'2027-01-20',amount:500000}}}}
  const projected=cashflowView(view,accountView(view,future,today),plan,{},today)
  assert.deepEqual(projected.beforeIncome.TWD,{day:'2027-01-20',balance:1417450})
})

test('bank templates map columns by name, support Taiwan dates, and validate debit/credit rows',()=>{
  const csv='說明,民國日期,貸方,借方\r\n餐費,1151208,,250.25\r\n薪資,115/12/9,32000,\r\n錯誤,115/12/8,20,10'
  const mapping=csvMappingInput({mode:'split',dateFormat:'roc',defaultCurrency:'TWD',columns:{ date:'民國日期',title:'說明',debit:'借方',credit:'貸方' }})
  assert.equal(describeCsv(csv).standard,false)
  const result=previewCsv(csv,[],today,mapping)
  assert.deepEqual(result.rows.map(row=>row.status),['ready','ready','error'])
  assert.deepEqual(result.rows.slice(0,2).map(row=>[row.entry.kind,row.entry.day,row.entry.amount]),[
    ['expense','2026-12-08',25025],['income','2026-12-09',3200000]
  ])
  assert.throws(()=>previewCsv(csv,[],today,{...mapping,columns:{...mapping.columns,debit:'does not exist'}}),/唯一/)
})
