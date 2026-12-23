import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkStorage, deploymentSettings } from './deployment.js'

test('Gmail deployment checks secrets, valid sources and adapters before starting', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'bill-radar-config-'))
  t.after(()=>rmSync(dir,{ recursive:true,force:true }))
  const filename=join(dir,'sources.json')
  const parser=join(dir,'parser.mjs')
  const env={ BILL_RADAR_MODE:'gmail',GOOGLE_CLIENT_ID:'testing',GOOGLE_CLIENT_SECRET:'protected-value',
    BILL_RADAR_OWNER:'OWNER@example.test',BILL_RADAR_ORIGIN:'https://bill.example.test',
    BILL_RADAR_SOURCES:filename,BILL_RADAR_DATA_DIR:join(dir,'data') }
  const bank={ id:'bank',name:'示範銀行',type:'bank',senders:['ALERTS@bank.example'],subjects:['消費'],gmailLabelId:'Label_2',parser }
  const wallet={ ...bank,id:'wallet',type:'wallet',parser:undefined,gmailLabelId:undefined }
  await assert.rejects(deploymentSettings({ ...env,GOOGLE_CLIENT_SECRET:'' }),/GOOGLE_CLIENT_SECRET/)
  await assert.rejects(deploymentSettings({ ...env,BILL_RADAR_ORIGIN:'https://bill.example.test/sources' }),/BILL_RADAR_ORIGIN/)
  writeFileSync(filename,JSON.stringify([{ ...bank,gmailLabelId:'bad label' },wallet]))
  await assert.rejects(deploymentSettings(env),/來源設定/)
  writeFileSync(filename,JSON.stringify([bank,wallet]))
  writeFileSync(parser,'export const parse = () => ({ transactions: [] })')
  const settings=await deploymentSettings(env)
  assert.equal(settings.config.owner,'owner@example.test')
  assert.equal(settings.sources[0].senders[0],'alerts@bank.example')
  assert.equal(typeof settings.adapters.get('bank'),'function')
  checkStorage(settings.directory)
  assert.deepEqual(readdirSync(settings.directory),[])
  assert.throws(()=>checkStorage(filename),/BILL_RADAR_DATA_DIR/)
})
