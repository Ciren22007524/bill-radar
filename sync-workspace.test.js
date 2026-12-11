import test from 'node:test'
import assert from 'node:assert/strict'
import { syncSource } from './gmail.js'
import { ledger, parse } from './ledger.js'
import { sourceMatch } from './source-config.js'
import { ingestMessage, replayInput, samplePreview, sourceInput, sourceStats, syncInterval } from './sync-workspace.js'

const today='2026-12-11'
const raw={
  senders:'Alerts@BANK.example\nalerts@bank.example', subjects:'消費通知\n退款通知', coverageTypes:['expense','refund'],
  coverage:'信用卡消費', enabled:true
}
const source={ id:'bank',...sourceInput(raw) }
const body=['類型：消費','日期：2026-12-10 08:30','店家：範例咖啡','幣別：TWD','金額：145'].join('\n')
const message={ id:'gmail-test',source:'bank',sender:'alerts@bank.example',subject:'消費通知',received:'2026-12-10T01:00:00.000Z',body }

test('source rules normalize address and match exact sender and subject phrases',()=>{
  assert.deepEqual(source.senders,['alerts@bank.example'])
  assert.deepEqual(sourceMatch(source,'銀行 <Alerts@BANK.example>','銀行消費通知'),{ enabled:true,sender:true,subject:true })
  assert.equal(sourceMatch(source,'alerts+other@bank.example','銀行消費通知').sender,false)
  assert.throws(()=>sourceInput({ ...raw,subjects:'任意\t主旨' }),/主旨片語/)
  assert.throws(()=>sourceInput({ ...raw,senders:'bank.example' }),/寄件地址/)
})

test('mail samples return validation and parser results independently of filtering',()=>{
  const valid=samplePreview(source,{ ...message,sender:'other@bank.example' },parse)
  assert.deepEqual(valid.rule,{ sender:false,subject:true,enabled:true })
  assert.equal(valid.parsed.transactions[0].amount,14500)
  const invalid=samplePreview(source,{body:'版面變更了'},parse)
  assert.equal(invalid.rule.subject,null)
  assert.match(invalid.error,/類型/)
  assert.match(samplePreview(source,{body},()=>({transactions:[]})).error,/必要/)
})

test('ingestion upserts a single ID and retains prior successful parse when replay fails',()=>{
  const state={ messages:{},sources:[source] }
  assert.equal(ingestMessage(state,message,parse),'added')
  assert.equal(ingestMessage(state,message,parse),'unchanged')
  const broken=()=>{ throw new Error('新格式缺少金額') }
  assert.equal(ingestMessage(state,message,broken),'failed')
  assert.equal(ledger(state).transactions.length,1)
  assert.equal(state.messages[message.id].retryError,'新格式缺少金額')
  assert.equal(ingestMessage(state,state.messages[message.id],parse),'updated')
  assert.equal(state.messages[message.id].retryError,undefined)
  assert.equal(Object.keys(state.messages).length,1)
})

test('date replay verifies inclusive Taipei bounds and paused sources',()=>{
  const range=replayInput({source:'bank',from:'2026-12-10',to:'2026-12-10'},[source],today)
  const interval=syncInterval(source,Date.parse(today),range)
  assert.equal(interval.from,Date.parse('2026-12-09T16:00:00.000Z'))
  assert.equal(interval.until,Date.parse('2026-12-10T16:00:00.000Z'))
  assert.throws(()=>replayInput({source:'bank',from:'2026-12-10',to:today},[{...source,enabled:false}],today),/啟用/)
  assert.throws(()=>replayInput({source:'',from:'2026-12-11',to:'2026-12-12'},[source],today),/日期/)
})

test('Gmail checks candidate metadata and dates before requesting content and deduplicates pages',async t=>{
  const window=syncInterval(source,Date.parse(today),{ from:'2026-12-10',to:'2026-12-10' })
  const stats=sourceStats(source,window)
  const downloads=[]
  const calls=[]
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input)
    const end=url.pathname.split('/').at(-1)
    if (end==='messages') {
      calls.push(url.searchParams.get('q'))
      return Response.json(url.searchParams.has('pageToken')?
        {messages:[{id:'yes'},{id:'last'}]}:{messages:[{id:'outside'},{id:'sender'},{id:'yes'}],nextPageToken:'more'})
    }
    const format=url.searchParams.get('format')
    if (format==='full') downloads.push(end)
    const headers=[{name:'From',value:end==='sender'?'other@bank.example':'銀行 <alerts@bank.example>'},{name:'Subject',value:'消費通知'}]
    return Response.json({internalDate:String(end==='outside'?window.until:window.from),payload:{headers,mimeType:'text/plain',body:{data:Buffer.from(body).toString('base64url')}}})
  })
  const records=[]
  await syncSource(source,'fake',record=>{records.push(record);return 'added'}, {window,stats})
  assert.deepEqual(downloads,['yes','last'])
  assert.deepEqual(records.map(record=>record.id),['gmail-yes','gmail-last'])
  assert.equal(records[0].body,body)
  assert.equal(stats.read,4)
  assert.equal(stats.skipped,2)
  assert.ok(calls.every(q=>q.includes('before:') && q.includes('from:alerts@bank.example')))
})
