import assert from 'node:assert/strict'
import test from 'node:test'
import webPush from 'web-push'
import { financeAlerts, installmentInput, installmentsView, previewCsv } from './workspace-finance.js'
import { createBackup, mergeBackup } from './finance.js'
import { configurePush, deviceInput } from './push.js'

const today='2026-12-10'

test('CSV import labels ledger duplicates and invalid rows while accepting quoted UTF-8 values',()=>{
  const csv='\uFEFFdate,description,type,amount,currency,card\r\n'+
    '2026-12-10,"測試, 商店",expense,23.29,TWD,0001\r\n'+
    '2026-12-10,"測試, 商店",expense,23.29,TWD,0001\r\n'+
    '2026-12-11,未來,expense,1,TWD,\r\n'+
    '2026-11-01,"商家 ""名稱""",待分類,100,TWD,'
  const result=previewCsv(csv,[],today)
  assert.deepEqual(result.rows.map(row=>row.status),['ready','duplicate','error','ready'])
  assert.deepEqual(result.rows[0].entry,{ title:'測試, 商店',kind:'expense',amount:2329,currency:'TWD',day:today,category:'其他支出',card:'0001' })
  assert.equal(result.rows[3].entry.title,'商家 "名稱"')
  assert.equal(result.rows[3].entry.kind,'unclassified')
  assert.notEqual(previewCsv(csv,[result.rows[0].entry],today).version,result.version)
  assert.equal(previewCsv(csv,[{ ...result.rows[0].entry,card:'0002' }],today).rows[0].status,'ready')
  assert.throws(()=>previewCsv('date,date,description,type,amount,currency\n2026-12-10,2026-12-10,a,expense,1,TWD',[],today),/欄名重複/)
  assert.throws(()=>previewCsv('date,description,type,amount,currency\n2026-12-10,"oops',[],today),/尚未關閉/)
})

test('installment schedules cross years and retain separate currency totals',()=>{
  const laptop=installmentInput({ title:'筆電',currency:'TWD',card:'0123',start:'2026-11',periods:4,amount:'1800.25' })
  const camera=installmentInput({ title:'相機',currency:'JPY',card:'',start:'2027-01',periods:2,amount:'4500' })
  const ended=installmentInput({ title:'已結束',currency:'USD',card:'',start:'2026-08',periods:1,amount:'10' })
  const view=installmentsView({ laptop,camera,ended },today)
  assert.equal(view.plans.find(item=>item.id==='laptop').remaining,3)
  assert.equal(view.plans.find(item=>item.id==='laptop').total,540075)
  assert.equal(view.plans.find(item=>item.id==='ended').next,'')
  assert.deepEqual(view.forecast[1],{ month:'2027-01',totals:{ TWD:180025,JPY:4500 },count:2 })
  assert.deepEqual(view.forecast[3].totals,{})
  assert.throws(()=>installmentInput({ title:'錯誤',currency:'JPY',start:'2027-01',periods:2,amount:'4.5' }),/精度/)
})

test('alerts require the current budget, latest unpaid bill, or repeated source problems',()=>{
  const reports={
    '2026-12/TWD':{ budgets:{ 餐飲美食:{ limit:10000,spent:8000 },娛樂訂閱:{ limit:10000,spent:7900 } } },
    '2026-11/TWD':{ budgets:{ 餐飲美食:{ limit:10000,spent:12000 } } }
  }
  const bills=[
    { key:'bank/1234/2026-12/TWD',mail:'a',source:'bank',card:'1234',currency:'TWD',paymentStatus:{ state:'soon',days:2 } },
    { key:'bank/1234/2026-11/TWD',mail:'b',source:'bank',card:'1234',currency:'TWD',paymentStatus:{ state:'overdue',days:-10 } },
    { key:'bank/4321/2026-12/TWD',mail:'c',source:'bank',card:'4321',currency:'TWD',paymentStatus:{ state:'paid' } }
  ]
  const sources=[{ id:'bank',error:'failure',errorStreak:2,failures:[] },{ id:'wallet',errorStreak:1,failures:[] }]
  const view=financeAlerts({ reports,bills,sources,today })
  assert.deepEqual(view.map(item=>item.type),['budget','bill','sync'])
  assert.equal(view[0].level,'near')
  assert.equal(view[1].bill,'a')
})

test('old import backup cannot resurrect a batch that was deliberately rolled back',()=>{
  const batch='import-11111111-1111-4111-8111-111111111111'
  const row='manual-11111111-1111-4111-8111-111111111111'
  const item={ name:'example.csv',created:'2026-12-10T00:00:00.000Z',ids:[row],undone:false }
  const sources=[]
  const output=createBackup({ sources,importBatches:{ [batch]:item },manual:{ [row]:{ title:'Test',kind:'expense',category:'其他支出',
    card:'',currency:'TWD',day:today,amount:100,importId:batch } } },'demo')
  const restored=mergeBackup({ sources,importBatches:{ [batch]:{ ...item,undone:true } } },output,'demo')
  assert.equal(restored.combined.manual[row],undefined)
  assert.equal(restored.combined.importBatches[batch].undone,true)
})

test('configured devices accept browser push service URLs and send a payload-free notification',async()=>{
  const bytes=length=>Buffer.alloc(length,1).toString('base64url')
  const keys={ p256dh:bytes(65),auth:bytes(16) }
  const endpoint='https://fcm.googleapis.com/fcm/send/test'
  const device=deviceInput({ endpoint,keys })
  assert.equal(device.subscription.endpoint,endpoint)
  assert.equal(deviceInput({endpoint},true).id,device.id)
  for (const url of ['https://localhost/push','https://fcm.googleapis.com.fake.test/','https://x@fcm.googleapis.com/test','http://fcm.googleapis.com/test']) {
    assert.throws(()=>deviceInput({ endpoint:url,keys }),/未支援/)
  }
  assert.equal(configurePush({},false),null)
  const vapid=webPush.generateVAPIDKeys()
  const config=configurePush({ BILL_RADAR_PUSH_PUBLIC_KEY:vapid.publicKey,BILL_RADAR_PUSH_PRIVATE_KEY:vapid.privateKey,
    BILL_RADAR_PUSH_CONTACT:'mailto:test@example.com' },true)
  assert.equal(config.publicKey,vapid.publicKey)
  assert.doesNotMatch(JSON.stringify(config),new RegExp(vapid.privateKey))
  const send=webPush.sendNotification
  try {
    webPush.sendNotification=async (subscription,payload)=>{
      assert.deepEqual(subscription,device.subscription)
      assert.equal(payload,null)
    }
    await config.send(device.subscription)
  } finally { webPush.sendNotification=send }
})
