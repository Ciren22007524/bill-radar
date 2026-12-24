import { mappedNotificationParser } from './notification-format.js'

export const coverageKinds = ['expense','refund','income','transfer','bill']
const emailPattern = /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i
const subjectPattern = /^[^\u0000-\u001f\u007f]{1,100}$/u
const unique = list => new Set(list).size===list.length
const listValid = (list,predicate) => Array.isArray(list) && list.length>0 && list.length<=25 && list.every(predicate) && unique(list)

function validFormat(format) {
  if (format===undefined) return true
  try {
    return Buffer.byteLength(JSON.stringify(format))<=8192 && Boolean(mappedNotificationParser(format))
  } catch { return false }
}

export function senderAddress(value) {
  if (typeof value!=='string') return ''
  return (/<([^<>]+)>\s*$/.exec(value)?.[1] || value).trim().toLowerCase()
}

export function validSourceSettings(settings) {
  return settings && typeof settings==='object' && !Array.isArray(settings) &&
    typeof settings.enabled==='boolean' &&
    listValid(settings.senders,entry=>typeof entry==='string' && entry.length<=254 && emailPattern.test(entry) && entry===entry.toLowerCase()) &&
    listValid(settings.subjects,entry=>typeof entry==='string' && entry===entry.trim() && subjectPattern.test(entry)) &&
    Array.isArray(settings.coverageTypes) && unique(settings.coverageTypes) && settings.coverageTypes.every(item=>coverageKinds.includes(item)) &&
    typeof settings.coverage==='string' && settings.coverage.length<=200 && validFormat(settings.notificationFormat)
}

export function sourceMatch(source,sender,subject) {
  return {
    sender:source.senders.includes(senderAddress(sender)),
    subject:typeof subject==='string' && source.subjects.some(phrase=>subject.includes(phrase)),
    enabled:source.enabled!==false
  }
}
