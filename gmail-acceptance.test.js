import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { localDate } from './ledger.js'

async function until(read,predicate) {
  const deadline=Date.now()+5000
  do {
    const value=await read()
    if (predicate(value)) return value
    await delay(25)
  } while(Date.now()<deadline)
  assert.fail('Timed out waiting for the expected synchronization state')
}

test('owner can preview, confirm, reconcile and recover Gmail sync through HTTP', async t=>{
  const directory=await mkdtemp(join(tmpdir(),'bill-radar-acceptance-'))
  t.after(()=>rm(directory,{ recursive:true,force:true }))
  const sources=JSON.parse(await readFile(new URL('./sources.example.json',import.meta.url),'utf8'))
  const labelId='Label_finance'
  sources[0].gmailLabelId=labelId
  const sourceFile=join(directory,'sources.json')
  await writeFile(sourceFile,JSON.stringify(sources))
  const today=localDate()
  const dayMs=86_400_000
  const received=Date.parse(today+'T00:00:00+08:00')-2*dayMs
  const mailDay=localDate(new Date(received))
  const purchaseDay=localDate(new Date(Date.parse(today.slice(0,7)+'-01T00:00:00+08:00')-dayMs))
  const period=purchaseDay.slice(0,7)
  const due=localDate(new Date(Date.now()+10*dayMs))
  const bank='alerts@bank.example',wallet='alerts@wallet.example'
  const tx=(type,title,amount,reference)=>'類型：'+type+'\n日期：'+purchaseDay+' 09:00\n店家：'+title+
    '\n金額：'+amount+'\n幣別：TWD\n卡片末四碼：4829\n參考號：'+reference
  const csv='date,description,type,amount,currency,reference\n'+purchaseDay+',測試店,expense,100,TWD,shared\n'+
    purchaseDay+',帳單補登入帳,refund,10,TWD,refund'
  const bill='類型：帳單\n帳單期別：'+period+'\n應繳金額：90\n繳款截止日：'+due+'\n幣別：TWD\n卡片末四碼：4829'
  const messages=new Map([
    ['bank-a',{ sender:bank,subject:'消費通知',received,body:tx('刷卡成功','測試店',100,'shared')
      .replace('類型：','通知類別：').replace('日期：','刷卡時間：').replace('店家：','特約商店：').replace('金額：','消費金額：') }],
    ['bank-b',{ sender:bank,subject:'消費通知',received,body:tx('消費','測試店',100,'distinct') }],
    ['wallet-a',{ sender:wallet,subject:'付款通知',received,body:tx('付款','測試店',100,'shared') }],
    ['bill',{ sender:bank,subject:'電子帳單',received,body:bill,attachment:true }],
    ['bad-format',{ sender:bank,subject:'入帳通知',received,body:'測試未識別版型' }],
    ['unlabelled',{ sender:bank,subject:'消費通知',received,body:tx('消費','無標籤',100,'x'),withoutLabel:true }],
    ['out-of-scope',{ sender:'other@bank.example',subject:'消費通知',received,body:tx('消費','範圍外',100,'x') }]
  ])
  let revoked=false,refreshes=0,attachmentReads=0,searchFailure=false,labelUnavailable=false
  let revokeFailure=false,revokeRequests=0
  const encode=value=>Buffer.from(value).toString('base64url')
  const originalFetch=globalThis.fetch
  t.mock.method(globalThis,'fetch',async (input,options)=>{
    const url=new URL(input)
    if (url.hostname==='127.0.0.1') return originalFetch(input,options)
    if (url.hostname==='oauth2.googleapis.com') {
      if (url.pathname==='/revoke') {
        assert.equal(options.method,'POST')
        assert.equal(options.body.get('token'),'mock-refresh')
        revokeRequests++
        return Response.json({}, { status:revokeFailure?503:200 })
      }
      if (options.body.get('code')==='identity-mock') return Response.json({ access_token:'identity-access',scope:'openid email' })
      if (options.body.get('grant_type')==='refresh_token') {
        refreshes++
        if (revoked) return Response.json({ error:'invalid_grant' },{ status:400 })
      }
      return Response.json({ access_token:'mock-access',refresh_token:'mock-refresh' })
    }
    if (url.hostname==='openidconnect.googleapis.com') return Response.json({ email_verified:true,email:'owner@example.test',sub:'test-owner' })
    assert.equal(url.hostname,'gmail.googleapis.com')
    const group=url.searchParams.get('q')?.includes(bank)
    if (url.pathname.endsWith('/labels/'+labelId)) {
      return labelUnavailable?Response.json({}, { status:404 }):Response.json({ id:labelId })
    }
    if (url.pathname.endsWith('/messages')) {
      assert.equal(url.searchParams.get('labelIds'),group?labelId:null)
      if (searchFailure) return Response.json({}, { status:503 })
      const hits=[...messages].filter(([,message])=>group?message.sender!==wallet:message.sender===wallet)
      return Response.json({ messages:hits.map(([id])=>({ id })) })
    }
    if (url.pathname.endsWith('/attachments/statement')) {
      attachmentReads++
      return Response.json({ data:encode(csv) })
    }
    const id=url.pathname.split('/').at(-1)
    const message=messages.get(id)
    const headers=[{ name:'From',value:message.sender },{ name:'Subject',value:message.subject }]
    const parts=[{ mimeType:'text/plain',body:{ data:encode(message.body) } }]
    if (message.attachment) parts.push({ mimeType:'text/csv',filename:'statement.csv',body:{ attachmentId:'statement',size:Buffer.byteLength(csv) } })
    if (url.searchParams.get('format')==='full') assert.ok(!['out-of-scope','unlabelled'].includes(id))
    return Response.json({ internalDate:String(message.received),labelIds:message.withoutLabel?[]:[labelId],payload:{ headers,parts } })
  })

  Object.assign(process.env,{ PORT:'0',BILL_RADAR_DATA_DIR:directory,BILL_RADAR_MODE:'gmail',
    BILL_RADAR_SOURCES:sourceFile,BILL_RADAR_OWNER:'owner@example.test',
    GOOGLE_CLIENT_ID:'mock-client',GOOGLE_CLIENT_SECRET:'mock-secret',BILL_RADAR_ORIGIN:'http://localhost',BILL_RADAR_SYNC_INTERVAL_MS:'100' })
  const { server }=await import('./server.js')
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  if (!server.listening) await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  let session=''
  const call=(path,body)=>fetch(origin+path,{
    headers:{ Cookie:session,Origin:'http://localhost','Content-Type':'application/json' },
    ...(body?{ method:'POST',body:JSON.stringify(body) }:{})
  })
  const get=async path=>(await call(path)).json()
  const post=async (path,body,status=200)=>{
    const response=await call(path,body)
    assert.equal(response.status,status,JSON.stringify(await response.clone().json()))
    return response.json()
  }
  async function authorize(loginOnly=false) {
    const signin=await fetch(origin+(loginOnly?'/auth/login':'/auth/google'),{ redirect:'manual' })
    const request=new URL(signin.headers.get('location'))
    if (loginOnly) {
      assert.equal(request.searchParams.get('scope'),'openid email')
      assert.equal(request.searchParams.has('access_type'),false)
    } else assert.match(request.searchParams.get('scope'),/gmail\.readonly/)
    const oauth=signin.headers.getSetCookie()[0].split(';')[0]
    const result=await fetch(origin+'/auth/callback?state='+request.searchParams.get('state')+'&code='+(loginOnly?'identity-mock':'mock'),{
      redirect:'manual',headers:{ Cookie:oauth }
    })
    assert.equal(result.headers.get('location'),'/')
    session=result.headers.getSetCookie()[0].split(';')[0]
  }
  const dashboard=()=>get('/api/dashboard')
  // 同步讀取：非同步讀到一半時檔案仍開著，Windows 會拒絕同行程的伺服器取代它
  const disk=async()=>JSON.parse(readFileSync(join(directory,'gmail.json'),'utf8'))
  assert.equal((await call('/api/dashboard')).status,401)
  assert.deepEqual(await get('/healthz'),{ status:'ok' })
  await authorize(true)
  assert.equal((await dashboard()).connected,false)
  assert.equal((await disk()).refresh,undefined)
  await post('/api/sync',{},400)
  await authorize()
  const first=await dashboard()
  assert.equal(first.gmailNeedsPreview,true)
  assert.deepEqual(first.sources.map(source=>source.labelRestricted),[true,false])
  assert.equal(first.sources[0].parser,'mapping')
  assert.equal(refreshes,0)
  const range={ source:'',from:mailDay,to:mailDay }
  await post('/api/gmail-trial',range,202)
  const { trial }=await until(()=>get('/api/gmail-trial'),data=>data.trial.status!=='running')
  assert.equal(trial.status,'ready')
  assert.equal((await dashboard()).transactions.length,0)
  assert.equal(attachmentReads,1)
  assert.deepEqual((await disk()).messages,{})

  const imported=await post('/api/gmail-trial/confirm',{ id:trial.id,confirm:true,autoSync:false })
  assert.equal(imported.transactions.filter(row=>row.kind==='expense').length,2)
  assert.equal(imported.transactions.find(row=>row.kind==='refund').day,purchaseDay)
  assert.equal(imported.bills[0].period,period)
  assert.equal(imported.bills[0].due,due)
  assert.equal(imported.bills[0].detailSource,'csv')
  assert.equal(imported.sources[0].failures[0].id,'gmail-bad-format')
  assert.deepEqual(imported.bills[0].reconciliation.rows.map(row=>row.status),['matched','backfilled'])
  assert.equal((await disk()).messages['gmail-bill'].attachment.text,csv)
  await post('/api/gmail-trial/confirm',{ id:trial.id,confirm:true,autoSync:false })
  assert.equal(Object.keys((await disk()).messages).length,5)

  const replay=async window=>{
    const { syncRuns:[{ id }] }=await post('/api/sync-replay',window,202)
    return until(async()=>(await dashboard()).syncRuns.find(run=>run.id===id),run=>run?.status!=='running')
  }
  labelUnavailable=true
  assert.match((await replay({ ...range,source:'bank' })).sources[0].error,/找不到設定的 Gmail 標籤/)
  labelUnavailable=false
  searchFailure=true
  const missingDay=localDate(new Date(received-dayMs))
  assert.equal((await replay({ source:'bank',from:missingDay,to:missingDay })).sources[0].state,'error')
  const coverage=await get('/api/source-coverage?month='+missingDay.slice(0,7))
  assert.ok(coverage.sources[0].scan.gaps.some(gap=>gap.from<=missingDay && gap.to>=missingDay))
  searchFailure=false
  assert.equal((await replay(range)).sources.reduce((sum,item)=>sum+item.unchanged,0),4)
  assert.equal((await dashboard()).transactions.length,3)

  const totalBill=messages.get('bill')
  messages.set('summary',{ ...totalBill,attachment:false,body:bill.replace('4829','7315') })
  await replay(range)
  const existing=await post('/api/transaction',{ title:'店名縮寫',day:purchaseDay,amount:'44',kind:'expense',currency:'TWD',category:'其他支出' })
  const candidate=existing.transactions.find(row=>row.title==='店名縮寫')
  const supplement={ id:'gmail-summary',csv:'date,description,type,amount,currency\n'+purchaseDay+',補匯項目,expense,30,TWD\n'+
    purchaseDay+',帳單店名,expense,44,TWD' }
  const preview=await post('/api/statement-csv/preview',supplement)
  assert.deepEqual(preview.rows.map(row=>row.status),['backfilled','review'])
  const summary=async()=>(await dashboard()).bills.find(item=>item.mail===supplement.id)
  assert.equal((await summary()).coverage,'total')
  await post('/api/statement-csv/commit',{ ...supplement,revision:preview.revision })
  assert.equal((await summary()).detailSource,'upload')
  const row=preview.rows[1]
  const action={ type:'statement',id:row.id }
  await post('/api/review',{ ...action,choice:'ignore' })
  assert.equal((await summary()).reconciliation.rows[1].status,'ignored')
  await post('/api/review',{ ...action,choice:'reset' })
  assert.equal((await summary()).reconciliation.rows[1].status,'review')
  await post('/api/review',{ ...action,choice:candidate.id })
  assert.equal((await summary()).reconciliation.rows[1].transactionId,candidate.id)
  await replay(range)
  assert.ok((await dashboard()).transactions.some(item=>item.title==='補匯項目'))
  await post('/api/statement-csv/remove',{ id:supplement.id,confirm:true })
  assert.equal((await summary()).coverage,'total')
  assert.ok(!(await dashboard()).transactions.some(item=>item.title==='補匯項目'))

  if ((await dashboard()).statementPdfEnabled) {
    const id=supplement.id
    const pdf=(await readFile(new URL('./test/fixtures/statement-readable.pdf',import.meta.url))).toString('base64')
    const draft=await post('/api/statement-pdf/extract',{ id,pdf })
    assert.equal(draft.suggested,2)
    assert.equal((await summary()).coverage,'total')
    const upload={ id,csv:draft.csv,origin:'pdf' }
    const proposed=await post('/api/statement-csv/preview',upload)
    const importedPdf=await post('/api/statement-csv/commit',{ ...upload,revision:proposed.revision })
    assert.equal(importedPdf.bills.find(item=>item.mail===id).detailOrigin,'pdf')
    const stored=(await disk()).messages[id].statementUpload
    assert.equal(stored.text,draft.csv)
    assert.equal(stored.pdf,undefined)
    await post('/api/statement-csv/remove',{ id,confirm:true })
  }

  const backup=await get('/api/backup')
  const legacyText=tx('消費','修復後的交易',77,'recovered').replace('店家：','店名代號：')
  backup.records.messages['gmail-legacy-parse']={ id:'gmail-legacy-parse',source:'bank',status:'error',received:new Date(received).toISOString(),
    subject:'舊版解析失敗通知',body:legacyText,error:'舊版格式尚未支援' }
  const restore=await post('/api/restore-preview',{ backup })
  await post('/api/restore',{ backup,revision:restore.revision,confirm:true })
  const bankRules=(await dashboard()).sources[0]
  const format={ ...bankRules.deployedFormat,fields:{ ...bankRules.deployedFormat.fields,店家:['特約商店','店名代號'] } }
  const draft={ id:'bank',senders:bankRules.senders.join('\n'),subjects:bankRules.subjects.join('\n'),coverageTypes:bankRules.coverageTypes,
    coverage:bankRules.coverage,enabled:true,notificationFormat:JSON.stringify(format) }
  const bare=await post('/api/source-preview',{ id:'bank',body:legacyText })
  assert.ok(bare.error)
  const sample=await post('/api/source-preview',{ id:'bank',body:legacyText,draft })
  assert.equal(sample.parsed.transactions[0].title,'修復後的交易')
  assert.equal((await dashboard()).sources[0].formatOverride,undefined)
  await post('/api/source-settings',{ ...draft,notificationFormat:'{"fields":{"未知欄位":["名稱"]}}' },400)
  await post('/api/source-settings',draft)
  assert.deepEqual((await get('/api/backup')).records.sourceSettings.bank.notificationFormat,format)
  const ids=['gmail-legacy-parse','gmail-bad-format']
  const fetchesBefore=refreshes
  const retried=await post('/api/retry/preview',{ ids })
  assert.equal(retried.rows.filter(row=>!row.error).length,1)
  assert.equal((await disk()).messages['gmail-legacy-parse'].status,'error')
  assert.equal(retried.rows.some(row=>Object.hasOwn(row,'body')),false)
  await post('/api/retry/commit',{ ids,revision:'stale' },400)
  const repaired=await post('/api/retry/commit',{ ids,revision:retried.revision })
  assert.deepEqual(repaired.retry,{ fixed:1,remaining:1 })
  assert.equal(repaired.syncRuns[0].kind,'retry')
  assert.ok(repaired.transactions.some(item=>item.title==='修復後的交易'))
  assert.equal((await disk()).messages['gmail-legacy-parse'].id,'gmail-legacy-parse')
  assert.ok((await disk()).messages['gmail-bad-format'].retryAt)
  assert.equal(refreshes,fetchesBefore)
  await post('/api/retry/commit',{ ids,revision:retried.revision },400)
  const cleared=await post('/api/source-settings',{ ...draft,notificationFormat:'' })
  assert.equal(cleared.sources[0].formatOverride,undefined)
  assert.equal(cleared.sources[0].parser,'mapping')

  messages.set('background',{ sender:bank,subject:'消費通知',received:Date.now(),body:tx('消費','背景通知',200,'background') })
  await post('/api/gmail-auto-sync',{ enabled:true })
  await post('/api/logout',{})
  assert.equal((await call('/api/dashboard')).status,401)
  await until(disk,state=>Boolean(state.messages['gmail-background']))
  revoked=true
  await until(disk,state=>state.gmailReauthorize)
  const suspended=refreshes
  await delay(300)
  assert.equal(refreshes,suspended)
  revoked=false
  await authorize()
  await until(dashboard,view=>!view.gmailReauthorize && view.syncRuns[0]?.status==='completed')
  await post('/api/gmail-auto-sync',{ enabled:false })
  await until(dashboard,view=>view.syncRuns[0]?.status!=='running')
  revokeFailure=true
  await post('/api/gmail-disconnect',{ confirm:true },502)
  assert.equal((await dashboard()).connected,true)
  revokeFailure=false
  const disconnected=await post('/api/gmail-disconnect',{ confirm:true })
  assert.equal(disconnected.connected,false)
  assert.equal(disconnected.autoSync,false)
  assert.equal(revokeRequests,2)
  assert.ok(disconnected.transactions.some(item=>item.title==='背景通知'))
  assert.equal((await disk()).refresh,undefined)
  await post('/api/logout',{})
  await authorize(true)
  assert.equal((await dashboard()).connected,false)
  await authorize()
  const reconnected=await dashboard()
  assert.equal(reconnected.connected,true)
  assert.equal(reconnected.autoSync,false)
  assert.equal(reconnected.gmailNeedsPreview,false)
})
