import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mappedNotificationParser } from './notification-format.js'

test('notification aliases preserve financial meaning and reject contradictory fields', ()=>{
  const parse=mappedNotificationParser({
    fields:{ 類型:['通知種類'], 應繳金額:['本期費用'], 繳款截止日:['繳款期限'] },
    kinds:{ 信用卡結帳:'帳單' },dateFormat:'roc',defaultCurrency:'TWD'
  })
  const body='通知種類：信用卡結帳\n帳單期別：115/12\n卡片末四碼：4829\n本期費用：60\n繳款期限：116/1/08'
  const { bill }=parse(body)
  assert.equal(bill.period,'2026-12')
  assert.equal(bill.due,'2027-01-08')
  assert.equal(bill.amount,6000)
  assert.equal(bill.currency,'TWD')
  assert.equal(parse(body.replace('115/12','民國115年12月').replace('116/1/08','民國116年1月8日')).bill.due,'2027-01-08')
  assert.throws(()=>parse(body.replace('115/12','000/12')),/民國年份/)
  assert.equal(parse(body+'\n幣別：USD').bill.currency,'USD')
  assert.throws(()=>parse(body+'\n應繳金額：70'),/有不同值/)
  assert.throws(()=>mappedNotificationParser({ fields:{ 日期:['交易欄位'], 金額:['交易欄位'] } }),/重複/)
  assert.throws(()=>mappedNotificationParser({ kinds:{ 退款:'消費' } }),/交易類型別名/)
})
