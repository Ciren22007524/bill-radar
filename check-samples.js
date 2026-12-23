import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { gmailSources } from './deployment.js'
import { parse } from './ledger.js'
import { samplePreview, sourceDefaults } from './sync-workspace.js'

function fieldsMatch(expected,actual) {
  return actual && expected && typeof expected==='object' && !Array.isArray(expected) &&
    Object.keys(expected).every(field=>isDeepStrictEqual(expected[field],actual[field]))
}

try {
  const filename=process.argv[2]
  if (!filename) throw new Error('請提供去識別化樣本 JSON 檔案')
  const { sources,adapters }=await gmailSources(process.env.BILL_RADAR_SOURCES || './sources.example.json')
  let samples
  try { samples=JSON.parse(readFileSync(filename,'utf8')) }
  catch { throw new Error('無法讀取樣本 JSON') }
  if (!Array.isArray(samples) || !samples.length) throw new Error('樣本需為非空白 JSON 陣列')
  let passed=0
  for (const [index,input] of samples.entries()) {
    try {
      const source=sources.find(item=>item.id===input?.source)
      if (!source || !input.expected) throw new Error('請設定有效的來源與預期結果')
      const result=samplePreview(sourceDefaults(source),input,adapters.get(source.id) || parse)
      if (!result.rule.enabled || !result.rule.sender || !result.rule.subject) throw new Error('未通過寄件者或主旨規則')
      const expected=input.expected
      const parsed=result.parsed
      if (result.error) throw new Error('解析失敗')
      if (!Array.isArray(expected.transactions) || expected.transactions.length!==parsed.transactions.length ||
        !expected.transactions.every((row,i)=>fieldsMatch(row,parsed.transactions[i])) ||
        (expected.bill===undefined?Boolean(parsed.bill):!fieldsMatch(expected.bill,parsed.bill))) {
        throw new Error('交易或帳單欄位與預期不符')
      }
      passed++
    } catch (error) {
      console.error('第 '+(index+1)+' 筆樣本：'+error.message)
    }
  }
  console.log(passed+'／'+samples.length+' 筆樣本通過')
  if (passed!==samples.length) process.exitCode=1
} catch (error) {
  console.error(error.message)
  process.exitCode=1
}
