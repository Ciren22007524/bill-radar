import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { csvStatementRows } from './statement-csv.js'
import { canReadStatementPdf, extractStatementPdf } from './statement-pdf.js'

test('readable PDF suggestions transfer only compatible rows into statement CSV review',{ skip:!canReadStatementPdf() },async ()=>{
  const input=(await readFile(new URL('./test/fixtures/statement-readable.pdf',import.meta.url))).toString('base64')
  const result=await extractStatementPdf(input,'TWD')
  assert.equal(result.suggested,2)
  assert.equal(result.skipped,1)
  assert.match(result.text,/Foreign Purchase/)
  const preview=csvStatementRows(result.csv,{ currency:'TWD',card:'4829' },'2025-04-30')
  assert.deepEqual(preview.map(({ day,kind,amount })=>[day,kind,amount]),[
    ['2025-04-09','expense',12000],['2025-04-10','refund',2000]
  ])
  await assert.rejects(extractStatementPdf(Buffer.from('not a PDF').toString('base64'),'TWD'),/有效的 PDF/)
  const locked=(await readFile(new URL('./test/fixtures/statement-locked.pdf',import.meta.url))).toString('base64')
  await assert.rejects(extractStatementPdf(locked,'TWD'),/加密|密碼/)
})

test('date and merchant remain separate when Poppler narrows a Traditional Chinese column',{ skip:!canReadStatementPdf() },async ()=>{
  const input=(await readFile(new URL('./test/fixtures/statement-traditional-chinese.pdf',import.meta.url))).toString('base64')
  const result=await extractStatementPdf(input,'TWD')
  assert.equal(result.suggested,2)
  assert.equal(result.skipped,0)
  const [row,payment]=csvStatementRows(result.csv,{ currency:'TWD',card:'4829' },'2025-04-30')
  assert.equal(row.title,'範例商店')
  assert.equal(row.amount,35000)
  assert.equal(payment.kind,'transfer')
})
