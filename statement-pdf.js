import { execFile, spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { requireInput } from './finance.js'
import { dateValue, money } from './ledger.js'

export const PDF_LIMIT=2*1024*1024
const maxPages=20
const maxOcrPages=5
const textLimit=128*1024
const tools=['pdfinfo','pdftotext']
const env={ PATH:process.env.PATH,LC_ALL:'C',OMP_THREAD_LIMIT:'1',
  ...(process.env.TESSDATA_PREFIX?{ TESSDATA_PREFIX:process.env.TESSDATA_PREFIX }:{}) }
const run=promisify(execFile)
let active=0

export function canReadStatementPdf() {
  return tools.every(tool=>spawnSync(tool,['-v'],{ env,stdio:'ignore',timeout:2000 }).status===0)
}

export function statementOcrLanguages() {
  if (spawnSync('pdftoppm',['-v'],{ env,stdio:'ignore',timeout:2000 }).status!==0) return null
  const result=spawnSync('tesseract',['--list-langs'],{ env,encoding:'utf8',timeout:2000,maxBuffer:8192 })
  if (result.status!==0) return null
  const languages=(result.stdout || '').split(/\r?\n/).map(line=>line.trim())
  return languages.includes('eng')?(languages.includes('chi_tra')?'eng+chi_tra':'eng'):null
}

async function pdfTool(tool,args,timeout=8000) {
  try {
    return (await run(tool,args,{ env,encoding:'utf8',timeout,maxBuffer:textLimit,killSignal:'SIGKILL' })).stdout
  } catch (error) {
    requireInput(error.code!=='ENOENT','此部署尚未安裝 PDF 文字擷取工具')
    requireInput(!/password|encrypted/i.test(error.stderr || ''),'此 PDF 需要密碼或已加密，請改用可讀的帳單資料')
    requireInput(false,'PDF 無法讀取或檔案過於複雜')
  }
}

function ocrLines(tsv) {
  const lines=new Map()
  for (const row of tsv.split(/\r?\n/)) {
    const cells=row.split('\t')
    const word=cells[11]?.trim()
    if (cells[0]!=='5' || !word) continue
    const key=cells.slice(1,5).join('/')
    const [left,width,height,confidence]=[cells[6],cells[8],cells[9],cells[10]].map(Number)
    if (!lines.has(key)) lines.set(key,{ text:'',trusted:true,end:null })
    const line=lines.get(key)
    if (line.end!==null) {
      const gap=left-line.end
      if (gap>=Math.max(20,height*1.25)) line.text+='  '
      else if (!/\p{Script=Han}$/u.test(line.text) || !/^\p{Script=Han}/u.test(word)) line.text+=' '
    }
    line.text+=word
    line.end=left+width
    line.trusted &&=Number.isFinite(confidence) && confidence>=75
  }
  return [...lines.values()].map(({ text,trusted })=>({ text,trusted,ocr:true }))
}

async function recognizePage(filename,page,directory,languages,deadline) {
  const remaining=()=>{
    const time=deadline-Date.now()
    requireInput(time>0,'PDF 影像辨識逾時，請分成較少頁再試')
    return Math.min(8000,time)
  }
  const target=join(directory,'page-'+page)
  await pdfTool('pdftoppm',['-f',String(page),'-l',String(page),'-scale-to','2200','-singlefile','-png',filename,target],remaining())
  const tsv=await pdfTool('tesseract',[target+'.png','stdout','-l',languages,'--psm','6','-c','tessedit_create_tsv=1'],remaining())
  return ocrLines(tsv)
}

function suggestRows(lines,currency) {
  const rows=[]
  let skipped=0
  for (const line of lines) {
    const candidate=/^(\d{4}[/-]\d{1,2}[/-]\d{1,2})[ \t]+(.+)$/.exec(line.text.normalize('NFKC').trim())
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
      if (!line.trusted || (line.ocr && cells.length!==3) || cells.length<2 || cells.length>3 ||
        !title || title.length>120 || code.toUpperCase()!==currency || !money(unsigned,currency) || rows.length>=400) {
        skipped++
        continue
      }
      rows.push([day,title,kind,unsigned,currency])
    } catch { skipped++ }
  }
  const csv=['date,description,type,amount,currency',...rows.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(','))].join('\n')
  return { csv,suggested:rows.length,skipped }
}

export async function extractStatementPdf(encoded,currency,{ languages=null,forceOcr=false }={}) {
  requireInput(typeof encoded==='string' && encoded.length<=Math.ceil(PDF_LIMIT/3)*4 && /^[A-Za-z0-9+/]+={0,2}$/.test(encoded),'請上傳 2 MB 內的 PDF')
  const bytes=Buffer.from(encoded,'base64')
  requireInput(bytes.length<=PDF_LIMIT && bytes.subarray(0,5).toString()==='%PDF-','請上傳有效的 PDF')
  requireInput(!forceOcr || languages,'此部署尚未啟用 PDF 影像辨識')
  requireInput(active<2,'PDF 擷取忙碌中，請稍後重試')
  active++
  let directory
  try {
    directory=await mkdtemp(join(tmpdir(),'bill-radar-pdf-'))
    const filename=join(directory,'statement.pdf')
    await writeFile(filename,bytes,{ mode:0o600 })
    const info=await pdfTool('pdfinfo',[filename])
    const encrypted=[...info.matchAll(/^Encrypted:[ \t]+(yes|no)\b/gm)]
    requireInput(encrypted.length===1 && encrypted[0][1]==='no','此 PDF 已加密或無法確認權限，請改用可讀的帳單資料')
    const pageCounts=[...info.matchAll(/^Pages:[ \t]+(\d+)[ \t]*$/gm)]
    const pages=Number(pageCounts[0]?.[1])
    requireInput(pageCounts.length===1 && pages>0 && pages<=maxPages,'PDF 頁數上限為 '+maxPages+' 頁')
    const extracted=forceOcr?[]:(await pdfTool('pdftotext',['-layout','-l',String(pages),'-enc','UTF-8',filename,'-'])).split('\f')
    const pageTexts=Array.from({ length:pages },(_,index)=>extracted[index]?.trim() || '')
    const missing=pageTexts.flatMap((text,index)=>text?[]:[index+1])
    const ocrPages=languages?missing:[]
    requireInput(ocrPages.length<=maxOcrPages,'每次最多辨識 5 頁影像，請分成較少頁再試')
    const deadline=Date.now()+35_000
    const lines=[]
    let unreadPages=0
    for (const [index,text] of pageTexts.entries()) {
      const pageLines=text?text.split('\n').map(line=>({ text:line,trusted:true })):
        languages?await recognizePage(filename,index+1,directory,languages,deadline):[]
      if (!pageLines.length) unreadPages++
      lines.push(...pageLines)
    }
    requireInput(lines.length,'PDF 沒有可讀文字，請使用可辨識的掃描檔或銀行匯出的 CSV')
    const text=lines.map(line=>line.text).join('\n')
    requireInput(Buffer.byteLength(text)<=textLimit,'PDF 文字超過上限，請分成較少頁再試')
    return { text,ocrPages:ocrPages.length,unreadPages,...suggestRows(lines,currency) }
  } finally {
    active--
    if (directory) await rm(directory,{ recursive:true,force:true })
  }
}
