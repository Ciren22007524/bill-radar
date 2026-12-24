import { requireInput } from './finance.js'
import { previewCsv, readCsv } from './workspace-finance.js'

const optionalColumns={
  reference:['參考號','交易參考號','reference'],
  original:['原交易參考號','original_reference']
}

export function csvStatementRows(text,bill,today) {
  const [header,...lines]=readCsv(text)
  const labels=header?.cells.map(cell=>cell.trim().toLowerCase()) || []
  const references=Object.fromEntries(Object.entries(optionalColumns).map(([key,names])=>{
    const indices=labels.flatMap((label,index)=>names.includes(label)?[index]:[])
    requireInput(indices.length<=1,'附件中有重複的交易參考號欄位')
    return [key,indices[0]]
  }))
  return previewCsv(text,[],today).rows.map(({ line,entry,reason },index)=>{
    requireInput(entry,'CSV 第 '+line+' 列無效，'+reason)
    requireInput(['expense','refund','transfer'].includes(entry.kind),'CSV 第 '+line+' 列的帳單交易類型無效')
    requireInput(entry.currency===bill.currency && (!entry.card || entry.card===bill.card),'CSV 第 '+line+' 列的幣別或卡片與帳單不同')
    requireInput(!bill.start || (entry.day>=bill.start && entry.day<=bill.end),'CSV 第 '+line+' 列超出帳單涵蓋日期')
    return { ...entry,card:bill.card,time:null,...Object.fromEntries(Object.entries(references).map(([key,column])=>
      [key,lines[index].cells[column]?.trim() || ''])) }
  })
}

export function withStatementDetails(parsed,attachment,today,detailSource='csv') {
  if (!parsed?.bill || parsed.transactions?.length || !attachment) return parsed
  try {
    requireInput(!attachment.issue,attachment.issue)
    const transactions=csvStatementRows(attachment.text,parsed.bill,today)
    const { detailIssue,...bill }=parsed.bill
    return { transactions,bill:{ ...bill,count:transactions.length,coverage:'details',detailSource,
      ...(detailSource==='upload' && attachment.origin==='pdf'?{ detailOrigin:'pdf' }:{}) } }
  } catch (error) {
    return { ...parsed,bill:{ ...parsed.bill,detailIssue:String(error.message).slice(0,300) } }
  }
}
