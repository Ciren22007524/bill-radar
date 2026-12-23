import { notificationKinds, parse, zones } from './ledger.js'

const transactionDates=['日期','交易日期','交易時間','入帳日期']
const billDates=['繳款截止日','結帳起日','結帳迄日']
const dateFields=new Set([...transactionDates,...billDates])
const headerFields=new Set([
  '類型','交易類型','用途','摘要','店家','商家','交易說明','說明','幣別','金額','交易金額','入帳金額','分類',
  '卡片末四碼','卡號末四碼','付款方式','參考號','交易參考號','交易序號','原交易參考號',
  '帳單期別','應繳金額',...dateFields
])
const controls=new Set(['fields','kinds','dateFormat','defaultCurrency'])
const object=value=>value && typeof value==='object' && !Array.isArray(value)
const normalized=value=>value.normalize('NFKC').trim()
const label=value=>typeof value==='string' && /^[^:\r\n\u0000-\u001f\u007f]{1,80}$/u.test(normalized(value))

function fieldMap(input) {
  const aliases=new Map()
  for (const [field,values] of Object.entries(input)) {
    if (!headerFields.has(field) || !Array.isArray(values) || !values.length || values.length>15) throw new Error('欄位對應格式無效')
    for (const value of values) {
      if (!label(value) || headerFields.has(normalized(value)) || aliases.has(normalized(value)) || normalized(value)==='明細') {
        throw new Error('欄位別名無效或重複')
      }
      aliases.set(normalized(value),field)
    }
  }
  return aliases
}

function kindMap(input) {
  const aliases=new Map()
  for (const [alias,kind] of Object.entries(input)) {
    if (!label(alias) || aliases.has(normalized(alias)) || notificationKinds.includes(normalized(alias)) || !notificationKinds.includes(kind)) {
      throw new Error('交易類型別名無效或重複')
    }
    aliases.set(normalized(alias),kind)
  }
  return aliases
}

function calendarValue(value,field) {
  const numeric=value.replace(/年\s*/g,'/').replace(/月\s*/g,'/').replace(/日(?=\s|$)/g,'')
  if (field==='帳單期別') {
    const match=/^(?:民國\s*)?(\d{1,3})[/-](\d{1,2})\/?$/.exec(numeric)
    if (!match) return value
    if (Number(match[1])<1) throw new Error('民國年份無效')
    return (1911+Number(match[1]))+'-'+match[2].padStart(2,'0')
  }
  const match=/^(?:民國\s*)?(\d{1,3})[/-](\d{1,2})[/-](\d{1,2})(\s+\d{2}:\d{2}(?::\d{2})?)?$/.exec(numeric)
  if (!match) return value
  if (Number(match[1])<1) throw new Error('民國年份無效')
  return [1911+Number(match[1]),match[2],match[3]].join('-')+(match[4] || '')
}

export function mappedNotificationParser(format) {
  if (!object(format) || Object.keys(format).some(key=>!controls.has(key)) ||
    (format.fields!==undefined && !object(format.fields)) || (format.kinds!==undefined && !object(format.kinds)) ||
    (format.dateFormat!==undefined && !['auto','roc'].includes(format.dateFormat)) ||
    (format.defaultCurrency!==undefined && (typeof format.defaultCurrency!=='string' || !Object.hasOwn(zones,format.defaultCurrency)))) {
    throw new Error('通知版型設定無效')
  }
  const fields=fieldMap(format.fields || {})
  const kinds=kindMap(format.kinds || {})
  return body=>{
    const lines=body.normalize('NFKC').split(/\r?\n/)
    const detailStart=lines.findIndex(line=>/^明細\s*:\s*$/.test(line.trim()))
    const headers=detailStart<0?lines:lines.slice(0,detailStart)
    const recognized=new Map()
    const converted=headers.map(line=>{
      const match=/^\s*([^:]+?)\s*:\s*(.*?)\s*$/.exec(line)
      if (!match) return line
      const field=fields.get(match[1]) || match[1]
      if (!headerFields.has(field)) return line
      let value=match[2]
      if (field==='類型' || field==='交易類型') value=kinds.get(value) || value
      if (format.dateFormat==='roc' && (dateFields.has(field) || field==='帳單期別')) value=calendarValue(value,field)
      if (recognized.has(field) && recognized.get(field)!==value) throw new Error('通知中的「'+field+'」有不同值')
      recognized.set(field,value)
      return field+': '+value
    })
    if (format.defaultCurrency && !recognized.has('幣別')) converted.push('幣別: '+format.defaultCurrency)
    return parse([...converted,...(detailStart<0?[]:lines.slice(detailStart))].join('\n'))
  }
}
