import test from 'node:test'
import assert from 'node:assert/strict'
import { applyBatch, undoBatch } from './transaction-workspace.js'
import { accountView, closeView } from './accounts.js'
import { annualSummary } from './public/reporting.js'
import { annualCsv, monthlyReports } from './finance.js'

const today='2026-12-10'
const now=new Date('2026-12-10T10:00:00.000Z')
const item=(id,kind='expense',extra={})=>({ id,kind,amount:1050,category:'其他支出',currency:'TWD',day:today,title:id,
  evidence:[{ entryId:id }],source:'bank',...extra })

test('batch edits preserve manual details and earlier overrides, then undo atomically',()=>{
  const rows=[item('one'),item('two','refund',{ source:'csv' })]
  const state={ manual:{ two:{ category:'其他支出',importId:'batch',title:'two' } },
    edits:{ one:{ updated:'2026-12-09T04:00:00.000Z',fields:{ title:'新的交易說明' } } } }
  const view={ transactions:rows }
  const batch=applyBatch(state,view,{ operation:'category',category:'生活購物',ids:['one','two'] },today,now)
  assert.deepEqual(batch.fields.edits.one.fields,{ title:'新的交易說明',category:'生活購物' })
  assert.equal(batch.fields.manual.two.importId,'batch')
  assert.equal(batch.fields.manual.two.category,'生活購物')
  const applied={ ...state,...batch.fields,batchOperations:{ operation:batch.record } }
  const reverted=undoBatch(applied,view,'operation')
  assert.deepEqual(reverted.manual,state.manual)
  assert.deepEqual(reverted.edits,state.edits)
  assert.equal(reverted.batchOperations.operation.undone,true)
  const changed={ ...applied,manual:{ two:{ ...applied.manual.two,title:'Changed later' } } }
  assert.throws(()=>undoBatch(changed,view,'operation'),/後續修改/)
  assert.throws(()=>undoBatch(applied,{ transactions:[item('one','income'),rows[1]] },'operation'),/無法安全撤銷/)
  assert.throws(()=>applyBatch(state,{ transactions:[...rows,item('three','transfer')] },{ operation:'category',
    category:'生活購物',ids:['one','three'] },today,now),/支援支出與退款/)
  assert.equal(state.manual.two.category,'其他支出')
})

test('batch assignment rejects mismatched currency and refuses to move a paired transfer',()=>{
  const state={ accounts:{
    bank:{ currency:'TWD',opened:'2026-12-01',opening:10000 },
    cash:{ currency:'TWD',opened:'2026-12-01',opening:10000 }
  },accountAssignments:{ out:{ account:'bank',direction:'out' }, into:{ account:'cash',direction:'in' } },
    accountPairs:{ pair:{ out:'out',into:'into' } } }
  const view={ transactions:[item('out','transfer'),item('into','transfer'),item('jpy','expense',{ currency:'JPY' })] }
  assert.throws(()=>applyBatch(state,view,{ operation:'account',account:'cash',direction:'out',ids:['out'] },today,now),/請先解除配對/)
  assert.throws(()=>applyBatch(state,view,{ operation:'account',account:'bank',ids:['jpy'] },today,now),/幣別/)
  const batch=applyBatch(state,{ transactions:[item('income','income')] },{ operation:'account',account:'bank',ids:['income'] },today,now)
  const committed={ ...state,...batch.fields,batchOperations:{ operation:batch.record } }
  assert.equal(accountView({ transactions:[item('income','income')] },committed,today).accounts[0].balance,11050)
  assert.deepEqual(undoBatch(committed,{ transactions:[item('income','income')] },'operation').accountAssignments,state.accountAssignments)
})

test('balance reconciliation compares the chosen closing day and tracks unassigned candidates',()=>{
  const view={ transactions:[
    item('before','expense',{ day:'2026-12-03' }),item('later','income'),item('unknown','expense',{ day:'2026-12-04' }),
    item('different','expense',{ day:'2026-12-03',currency:'USD' })
  ],review:[],bills:[] }
  const state={ accounts:{ bank:{currency:'TWD',opened:'2026-12-01',opening:10000} },
    accountAssignments:{ before:{account:'bank',direction:'out'},later:{account:'bank',direction:'in'} },
    balanceChecks:{ actual:{account:'bank',day:'2026-12-05',observed:8000,notes:'帳單',updated:now.toISOString()} } }
  const accounts=accountView(view,state,today)
  assert.equal(accounts.accounts[0].balance,10000)
  assert.deepEqual(accounts.checks.map(row=>[row.estimated,row.difference,row.candidates]),[[8950,-950,['unknown']]])
  const recheck=accountView(view,{ ...state,accountAssignments:{ ...state.accountAssignments,unknown:{ account:'bank',direction:'out' } } },today)
  assert.equal(recheck.checks[0].difference,100)
  assert.equal(closeView(view,accounts,{},today)['2026-12'].checks.balanceChecks,1)
})

test('annual reporting keeps currencies and years separate and subtracts refunds',()=>{
  const reports=monthlyReports([
    item('spending','expense',{ day:'2026-01-15',category:'生活購物' }),
    item('refund','refund',{ day:'2026-12-01',category:'生活購物' }),
    item('salary','income',{ day:'2026-03-12',amount:900000 }),
    item('dollars','income',{ day:'2026-12-03',amount:20000,currency:'USD' }),
    item('old','income',{ day:'2025-12-03',amount:250000 })
  ])
  const { months,totals }=annualSummary(reports,'2026','TWD')
  assert.equal(months.length,12)
  assert.equal(months[11].expense,-1050)
  assert.deepEqual(totals,{ income:900000,expense:0,balance:900000,count:3,amounts:{ 生活購物:0 } })
  assert.match(annualCsv(reports,'2026','TWD'),/全年合計,TWD,9000\.00,0\.00,9000\.00,3/)
})
