import test from 'node:test'
import assert from 'node:assert/strict'
import { accountView } from './accounts.js'
import { changeAccountRule, changeAdvance, changeLabels, changeRepayment, changeSplit, detachDetails } from './details-actions.js'
import { ledger, putMessage } from './ledger.js'
import { createBackup, mergeBackup, monthlyReports } from './finance.js'
import { projectSummary } from './transaction-details.js'

const today='2026-12-10'
const purchase='demo-original:0'
const base=()=>{
  const state={ messages:{},sources:[{ id:'bank',type:'bank' }],projects:{ 'project-11111111-1111-4111-8111-111111111111':{name:'旅遊',notes:''} } }
  for (const [id,kind,title,date,amount,extra] of [
    ['demo-original','消費','一起吃飯','2026-11-30',150,'參考號：seq'],
    ['demo-refund','退款','餐點退款','2026-12-01','0.03','原交易參考號：seq'],
    ['demo-repaid','入帳','朋友匯入','2026-12-03','50.03','']
  ]) putMessage(state,{ id,source:'bank',subject:title,received:date+'T12:00:00.000Z',
    body:`類型：${kind}\n店家：${title}\n日期：${date}\n金額：${amount}\n幣別：TWD\n卡片末四碼：4829\n分類：餐飲美食\n${extra}` })
  return state
}

test('split spending and proportional refunds preserve original totals and exact currency units',()=>{
  const state=base()
  const parts=[{ category:'餐飲美食',amount:'100' },{ category:'生活購物',amount:'50' }]
  Object.assign(state,changeSplit(state,ledger(state),{ id:purchase,parts }))
  const view=ledger(state)
  assert.equal(view.transactions.length,3)
  assert.equal(view.transactions.find(row=>row.id===purchase).amount,15000)
  const reports=monthlyReports(view.transactions)
  assert.deepEqual(reports['2026-11/TWD'].amounts,{ 餐飲美食:10000,生活購物:5000 })
  assert.deepEqual(reports['2026-12/TWD'].amounts,{ 餐飲美食:-2,生活購物:-1 })
  assert.throws(()=>changeSplit(state,view,{ id:purchase,parts:[{category:'餐飲美食',amount:'1'},{category:'生活購物',amount:'1'}] }),/加總/)
  state.edits={ [purchase]:{ updated:'2026-12-10T00:00:00Z',fields:{ amount:14900 } } }
  assert.equal(ledger(state).transactions.find(row=>row.id===purchase).splitStale,true)
})

test('partial reimbursement settles one person, excludes the credit from income and inherits projects',()=>{
  const state=base()
  const project=Object.keys(state.projects)[0]
  Object.assign(state,changeLabels(state,ledger(state),{ id:purchase,project,tags:'旅遊,旅遊, 食物' }))
  Object.assign(state,changeAdvance(state,ledger(state),{ id:purchase,shares:[{ name:'小安',amount:'75.03' }] }))
  const advance=ledger(state).advances[0]
  assert.equal(advance.ownAmount,7497)
  const link={ id:'demo-repaid:0',original:purchase,person:advance.people[0].id }
  Object.assign(state,changeRepayment(state,ledger(state),link,today))
  let view=ledger(state)
  assert.equal(view.advances[0].remaining,2500)
  assert.equal(view.review.some(item=>item.entry.id===link.id),false)
  assert.equal(view.transactions.find(row=>row.id===link.id).project,project)
  assert.equal(monthlyReports(view.transactions)['2026-12/TWD'].income,0)
  assert.equal(monthlyReports(view.transactions)['2026-12/TWD'].expense,-5006)
  assert.equal(projectSummary(state.projects,view.transactions)[0].totals.TWD.expense,9994)
  assert.throws(()=>changeRepayment(state,view,link,today),/未配對/)
  Object.assign(state,changeRepayment(state,view,{ ...link,mode:'manual',amount:'10',day:today },today))
  view=ledger(state)
  assert.equal(view.advances[0].remaining,1500)
  const manualId=view.advances[0].people[0].transactions.find(row=>row.id.startsWith('manual-')).id
  const restored=mergeBackup({ sources:state.sources },createBackup(state,'demo'),'demo').combined
  assert.deepEqual(restored.advances,state.advances)
  assert.deepEqual(restored.repayments,state.repayments)
  Object.assign(state,changeRepayment(state,view,{ id:manualId,action:'delete' },today))
  assert.equal(ledger(state).transactions.find(row=>row.id===manualId).kind,'unclassified')
  assert.deepEqual(detachDetails(state,new Set([purchase])).repayments,{})
})

test('unique account rules use source, card and CSV evidence, while conflicts stay unassigned',()=>{
  const state=base()
  state.accounts={ a:{name:'A',currency:'TWD',opened:'2026-11-01',opening:0}, b:{name:'B',currency:'TWD',opened:'2026-11-01',opening:0} }
  state.csvTemplates={ csv:{ name:'來源樣本' } }
  state.manual={ imported:{ day:today,kind:'expense',amount:100,title:'CSV',currency:'TWD',category:'其他支出',card:'',
    importId:'import',templateId:'csv' } }
  Object.assign(state,changeAccountRule(state,{ name:'卡片',account:'a',enabled:true,source:'bank',card:'4829' }))
  Object.assign(state,changeAccountRule(state,{ name:'CSV 範本',account:'b',enabled:true,template:'csv' }))
  let accounts=accountView(ledger(state),state,today)
  assert.equal(accounts.assignments[purchase].method,'rule')
  assert.equal(accounts.assignments.imported.account,'b')
  Object.assign(state,changeAccountRule(state,{ name:'第二個候選',account:'b',enabled:true,source:'bank' }))
  accounts=accountView(ledger(state),state,today)
  assert.equal(accounts.assignments[purchase],undefined)
  assert.equal(accounts.suggestions[purchase].length,2)
  state.accountAssignments={ [purchase]:{ account:'a',direction:'out' },imported:{ blocked:true } }
  accounts=accountView(ledger(state),state,today)
  assert.equal(accounts.assignments[purchase].account,'a')
  assert.equal(accounts.assignments.imported,undefined)
  assert.ok(accounts.skipped.includes('imported'))
})
