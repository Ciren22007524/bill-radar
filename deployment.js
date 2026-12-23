import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { demoSources } from './demo.js'
import { sourceDefaults } from './sync-workspace.js'
import { validSourceSettings } from './source-config.js'
import { mappedNotificationParser } from './notification-format.js'

const oauthVariables={
  clientId:'GOOGLE_CLIENT_ID',clientSecret:'GOOGLE_CLIENT_SECRET',owner:'BILL_RADAR_OWNER',origin:'BILL_RADAR_ORIGIN'
}
const labelPattern=/^[A-Za-z0-9_-]{1,128}$/

function readSettings(filename) {
  let contents
  try { contents=readFileSync(filename,'utf8') }
  catch (error) { throw new Error('無法讀取 BILL_RADAR_SOURCES（'+error.code+'）') }
  try { return JSON.parse(contents) }
  catch { throw new Error('BILL_RADAR_SOURCES 必須是有效的 JSON') }
}

function validSource(source) {
  return source && typeof source==='object' && typeof source.id==='string' &&
    /^[a-z0-9_-]+$/i.test(source.id) && !['manual','csv'].includes(source.id.toLowerCase()) && !Object.hasOwn(Object.prototype,source.id) &&
    typeof source.name==='string' && source.name.trim() &&
    (source.gmailLabelId===undefined || typeof source.gmailLabelId==='string' && labelPattern.test(source.gmailLabelId)) &&
    (source.parser===undefined || typeof source.parser==='string' && source.parser.trim()) &&
    (source.statementCsvSubjects===undefined || source.type==='bank' && Array.isArray(source.statementCsvSubjects) &&
      source.statementCsvSubjects.length<=25 && source.statementCsvSubjects.every(phrase=>typeof phrase==='string' && phrase.trim() && phrase.length<=100))
}

function readGmailSources(filename) {
  const list=readSettings(filename)
  if (!Array.isArray(list) || list.length!==2 || !list.every(validSource) ||
    !['bank','wallet'].every(type=>list.filter(source=>source.type===type).length===1) || new Set(list.map(source=>source.id)).size!==2) {
    throw new Error('來源設定需包含一個銀行及一個電子支付來源，並使用唯一且有效的來源 ID')
  }
  const normalized=list.map(source=>Array.isArray(source.senders)?{ ...source,
    senders:source.senders.map(sender=>typeof sender==='string'?sender.toLowerCase():sender) }:source)
  if (!normalized.every(source=>validSourceSettings(sourceDefaults(source)))) {
    throw new Error('請確認各來源的寄件地址、主旨片語及涵蓋範圍')
  }
  return normalized
}

export async function gmailSources(filename) {
  const sources=readGmailSources(filename)
  const adapters=new Map()
  for (const source of sources.filter(item=>item.notificationFormat!==undefined)) {
    if (source.parser) throw new Error('來源 '+source.id+' 請選擇通知版型或自訂解析器其中之一')
    try { adapters.set(source.id,mappedNotificationParser(source.notificationFormat)) }
    catch (error) { throw new Error('來源 '+source.id+'：'+error.message) }
  }
  for (const source of sources.filter(item=>item.parser)) {
    let adapter
    try { ({ parse:adapter }=await import(pathToFileURL(resolve(source.parser)))) }
    catch { throw new Error('無法載入來源 '+source.id+' 的解析器模組') }
    if (typeof adapter!=='function') throw new Error('來源 '+source.id+' 的解析器需匯出 parse 函式')
    adapters.set(source.id,adapter)
  }
  return { sources,adapters }
}

export async function deploymentSettings(env) {
  const mode=env.BILL_RADAR_MODE || 'demo'
  if (!['demo','gmail'].includes(mode)) throw new Error('BILL_RADAR_MODE 需為 demo 或 gmail')
  const port=Number(env.PORT || 3000)
  if (!Number.isInteger(port) || port<0 || port>65535) throw new Error('PORT 需為 0 至 65535 的整數')
  const syncIntervalMs=Number(env.BILL_RADAR_SYNC_INTERVAL_MS || 600_000)
  if (!Number.isInteger(syncIntervalMs) || syncIntervalMs<1 || syncIntervalMs>2_147_483_647) {
    throw new Error('BILL_RADAR_SYNC_INTERVAL_MS 需為有效的正整數毫秒值')
  }
  const directory=resolve(env.BILL_RADAR_DATA_DIR || './data')
  const adapters=new Map()
  if (mode==='demo') return { mode,port,syncIntervalMs,directory,sources:demoSources,adapters,config:{} }

  const missing=Object.values(oauthVariables).filter(name=>!env[name]?.trim())
  if (missing.length) throw new Error('缺少 Gmail 部署設定：'+missing.join('、'))
  const config=Object.fromEntries(Object.entries(oauthVariables).map(([key,name])=>[key,env[name]]))
  config.owner=config.owner.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.owner)) throw new Error('BILL_RADAR_OWNER 需為 Google 帳號的完整信箱')
  const canonical=URL.canParse(config.origin) && new URL(config.origin).origin===config.origin
  if (!canonical || !(config.origin.startsWith('https:') || /^http:\/\/localhost(?::\d+)?$/.test(config.origin))) {
    throw new Error('BILL_RADAR_ORIGIN 需為 HTTPS 網站 origin，開發可使用 HTTP localhost')
  }
  const gmail=await gmailSources(env.BILL_RADAR_SOURCES || './sources.json')
  return { mode,port,syncIntervalMs,directory,...gmail,config }
}

export function checkStorage(directory) {
  let probe
  try {
    mkdirSync(directory,{ recursive:true,mode:0o700 })
    probe=mkdtempSync(join(directory,'.bill-radar-check-'))
    writeFileSync(join(probe,'pending'),'ok',{ mode:0o600,flag:'wx' })
    renameSync(join(probe,'pending'),join(probe,'saved'))
    if (readFileSync(join(probe,'saved'),'utf8')!=='ok') throw new Error()
  } catch (error) {
    throw new Error('BILL_RADAR_DATA_DIR 需允許寫入、讀取與改名'+(error.code?'（'+error.code+'）':''))
  } finally {
    if (probe) rmSync(probe,{ recursive:true,force:true })
  }
}
