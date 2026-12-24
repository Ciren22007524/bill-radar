import { execFile, spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { requireInput } from './finance.js'
import { dateValue, money } from './ledger.js'

export const PDF_LIMIT=2*1024*1024
const maxPages=20
const textLimit=128*1024
const tools=['pdfinfo','pdftotext']
const env={ PATH:process.env.PATH,LC_ALL:'C' }
const run=promisify(execFile)
let active=0

export function canReadStatementPdf() {
  return tools.every(tool=>spawnSync(tool,['-v'],{ env,stdio:'ignore',timeout:2000 }).status===0)
}

async function poppler(tool,args) {
  try {
    return (await run(tool,args,{ env,encoding:'utf8',timeout:8000,maxBuffer:textLimit,killSignal:'SIGKILL' })).stdout
  } catch (error) {
    requireInput(error.code!=='ENOENT','此部署尚未安裝 PDF 文字擷取工具')
    requireInput(!/password|encrypted/i.test(error.stderr || ''),'此 PDF 需要密碼或已加密，請改用可讀的帳單資料')
    requireInput(false,'PDF 無法讀取或檔案過於複雜')
  }
}

function suggestRows(text,currency) {
  const rows=[]
  let skipped=0
  for (const line of text.normalize('NFKC').split('\n')) {
    const candidate=/^(\d{4}[/-]\d{1,2}[/-]\d{1,2})[ \t]+(.+)$/.exec(line.trim())
    if (!candidate) continue
    const [,date,details]=candidate
    const cells=details.split(/ {2,}|\t+/)
    const [title,amount,code=currency]=cells
    try {
      const day=dateValue(date).day
      const numeric=amount?.replace(/^\((.+)\)$/,'-$1').replace(/^−/,'-') || ''
      const payment=/^(?:本期繳款|信用卡繳款|繳信用卡費|繳卡費|payment received|payment thank you)$/iu.test(title)
      const kind=payment?'transfer':numeric.startsWith('-')?'refund':'expense'
      const unsigned=numeric.replace(/^[+-]/,'')
      if (cells.length<2 || cells.length>3 || !title || title.length>120 || code!==currency || !money(unsigned,currency) || rows.length>=400) {
        skipped++
        continue
      }
      rows.push([day,title,kind,unsigned,currency])
    } catch { skipped++ }
  }
  const csv=['date,description,type,amount,currency',...rows.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(','))].join('\n')
  return { csv,suggested:rows.length,skipped }
}

export async function extractStatementPdf(encoded,currency) {
  requireInput(typeof encoded==='string' && encoded.length<=Math.ceil(PDF_LIMIT/3)*4 && /^[A-Za-z0-9+/]+={0,2}$/.test(encoded),'請上傳 2 MB 內的 PDF')
  const bytes=Buffer.from(encoded,'base64')
  requireInput(bytes.length<=PDF_LIMIT && bytes.subarray(0,5).toString()==='%PDF-','請上傳有效的 PDF')
  requireInput(active<2,'PDF 擷取忙碌中，請稍後重試')
  active++
  let directory
  try {
    directory=await mkdtemp(join(tmpdir(),'bill-radar-pdf-'))
    const filename=join(directory,'statement.pdf')
    await writeFile(filename,bytes,{ mode:0o600 })
    const info=await poppler('pdfinfo',[filename])
    const encrypted=[...info.matchAll(/^Encrypted:[ \t]+(yes|no)\b/gm)]
    requireInput(encrypted.length===1 && encrypted[0][1]==='no','此 PDF 已加密或無法確認權限，請改用可讀的帳單資料')
    const pageCounts=[...info.matchAll(/^Pages:[ \t]+(\d+)[ \t]*$/gm)]
    const pages=Number(pageCounts[0]?.[1])
    requireInput(pageCounts.length===1 && pages>0 && pages<=maxPages,'PDF 頁數上限為 '+maxPages+' 頁')
    const text=(await poppler('pdftotext',['-layout','-l',String(maxPages),'-enc','UTF-8',filename,'-'])).trim()
    requireInput(text,'PDF 沒有可擷取的文字，請使用銀行匯出的明細')
    return { text,...suggestRows(text,currency) }
  } finally {
    active--
    if (directory) await rm(directory,{ recursive:true,force:true })
  }
}
