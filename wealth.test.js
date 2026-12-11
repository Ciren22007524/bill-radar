import test from 'node:test'
import assert from 'node:assert/strict'
import { accountView, cashflowView } from './accounts.js'
import { scheduledCashflow, scheduleInput } from './cash-schedules.js'
import { demoSources, seedDemo } from './demo.js'
import { createBackup, mergeBackup } from './finance.js'
import { converter, exchangeReport, holdingInput, netWorth, rateInput } from './wealth.js'

const today='2026-12-10'
const demo=()=>{
  const state={ messages:{},sources:demoSources.map(item=>({ ...item })) }
  seedDemo(state,new Date(today+'T04:00:00Z'))
  return state
}

test('dated exchange rates apply precision, inverse rates and past-date selection',()=>{
  const rates={
    earlier:rateInput({from:'USD',to:'JPY',day:'2026-11-01',rate:'150.5'},today),
    recent:rateInput({from:'JPY',to:'USD',day:'2026-12-01',rate:'0.01'},today)
  }
  const convert=converter(rates)
  assert.equal(convert(1,'USD','JPY','2026-11-15').amount,2)
  assert.equal(convert(-1,'USD','JPY','2026-11-15').amount,-2)
  assert.equal(convert(50,'USD','JPY','2026-12-01').amount,50)
  assert.equal(convert(50,'USD','JPY','2026-12-01').quote.inverse,true)
  assert.deepEqual(convert(50,'USD','JPY','2026-10-04'),{amount:null,quote:null})
  assert.throws(()=>rateInput({from:'USD',to:'USD',day:today,rate:'1.2'},today),/不同幣別/)
})

test('net worth uses valuation history, card liabilities and missing-rate safeguards',()=>{
  const state=demo()
  const id='holding-11111111-1111-4111-8111-111111111111'
  const item=holdingInput({name:'美股',currency:'USD',kind:'asset',day:'2026-12-05',amount:'10'},today)
  state.holdings={ [id]:{name:item.name,currency:item.currency,kind:item.kind,values:{[item.day]:item.amount,'2026-12-08':1500}} }
  state.accounts={ 'account-11111111-1111-4111-8111-111111111111':{name:'備用金',currency:'TWD',type:'cash',opened:'2026-12-01',opening:5000000} }
  const absent=netWorth(state,today,'TWD')
  assert.equal(absent.totals,null)
  assert.deepEqual(absent.missing,['USD'])
  assert.equal(absent.original.USD,1500)
  state.exchangeRates={ 'fx-11111111-1111-4111-8111-111111111111':{from:'USD',to:'TWD',day:'2026-12-04',rate:'32'} }
  const earlier=netWorth(state,'2026-12-05','TWD')
  assert.equal(earlier.rows.find(row=>row.name==='美股').converted,32000)
  const current=netWorth(state,today,'TWD')
  assert.equal(current.rows.find(row=>row.name==='美股').converted,48000)
  assert.equal(current.totals.assets,5048000)
  assert.equal(current.totals.liabilities,1842000)
  assert.equal(current.totals.net,3206000)
  state.netWorthSnapshots={ 'net-worth-11111111-1111-4111-8111-111111111111':current }
  const restored=mergeBackup({sources:state.sources},createBackup(state,'demo'),'demo').combined
  assert.deepEqual(restored.netWorthSnapshots,state.netWorthSnapshots)
})

test('annual conversion identifies affected months and retains individual foreign-currency quotes',()=>{
  const rows=[
    { id:'a',title:'pay',day:'2026-11-01',kind:'income',amount:500,currency:'USD' },
    { id:'b',title:'purchase',day:'2026-12-04',kind:'expense',amount:350,currency:'USD',category:'其他支出' },
    { id:'c',title:'refund',day:'2026-12-04',kind:'refund',amount:100,currency:'USD',category:'其他支出' },
    { id:'d',title:'other',day:'2026-12-04',kind:'income',amount:100,currency:'TWD' }
  ]
  const result=exchangeReport(rows,{ rule:{from:'USD',to:'TWD',day:'2026-12-01',rate:'32.5'} },'2026','TWD')
  assert.deepEqual(result.missing,[{currency:'USD',day:'2026-11-01',count:1}])
  assert.equal(result.months[11].expense,8125)
  assert.equal(result.originals.USD.income,500)
  assert.equal(result.quotes[0].count,2)
  assert.equal(result.details.find(row=>row.id==='c').quote.day,'2026-12-01')
})

test('recurring cashflow clips short months and excludes settled events and duplicate legacy salary',()=>{
  const date='2028-01-31'
  const account={id:'bank',name:'銀行',currency:'TWD',opening:20000,opened:'2027-10-01',salary:{day:date,amount:1000}}
  const state={ accounts:{bank:account},accountAssignments:{pay:{account:'bank',direction:'in'}},
    cashSchedules:{ recurring:scheduleInput({name:'每月入帳',account:'bank',kind:'income',start:'2028-01',day:'31',amount:'10'},account) } }
  const view={ bills:[],transactions:[{id:'pay',kind:'income',currency:'TWD',day:'2028-01-29',amount:1000,evidence:[{entryId:'alias'}]}] }
  const accounts=accountView(view,state,date)
  let next=scheduledCashflow(state,view,accounts,date)
  assert.equal(next.occurrences[1].day,'2028-02-29')
  assert.deepEqual(next.occurrences[0].possible,['pay'])
  state.scheduleLinks={ 'recurring/2028-01':'alias' }
  next=scheduledCashflow(state,view,accounts,date)
  assert.equal(next.occurrences[0].linked,'pay')
  assert.equal(next.forecast.some(item=>item.day===date),false)
  assert.equal(cashflowView(view,accounts,{plans:[],forecast:[]},{},date,next).events.some(item=>item.day===date),false)
  assert.ok(scheduledCashflow(state,view,accounts,'2028-02-15').occurrences.some(row=>row.linked==='pay'))
})
