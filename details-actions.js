import { randomUUID } from 'node:crypto'
import { categories, money, normalizeRuleText, transactionKinds } from './ledger.js'
import { requireInput, transactionInput } from './finance.js'
import { detailAliases } from './transaction-details.js'

const word=value=>typeof value==='string'?value.trim():''
const stamp=()=>new Date().toISOString()
function positive(value,currency) {
  let amount
  try { amount=money(value,currency) } catch { requireInput(false,'請輸入符合幣別精度的金額') }
  requireInput(amount>0,'金額必須大於零')
  return amount
}
function forEntry(records,entry) {
  const next={ ...records }
  for (const id of detailAliases(entry)) delete next[id]
  return next
}
function needEntry(view,id) {
  const entry=view.transactions.find(item=>item.id===id)
  requireInput(entry,'找不到要更新的交易')
  return entry
}

export function changeSplit(state,view,input) {
  const entry=needEntry(view,input.id)
  const splits=forEntry(state.splits,entry)
  if (input.action!=='delete') {
    requireInput(['expense','refund'].includes(entry.kind) && !entry.repayment,'拆分只適用支出或退款')
    requireInput(Array.isArray(input.parts) && input.parts.length>=2 && input.parts.length<=12,'請輸入 2 到 12 筆拆分明細')
    const parts=input.parts.map(row=>{
      requireInput(categories.includes(row?.category),'請選擇有效的分類')
      return { category:row.category,amount:positive(row.amount,entry.currency) }
    })
    requireInput(new Set(parts.map(item=>item.category)).size===parts.length,'每個拆分類別只可出現一次')
    requireInput(parts.reduce((sum,part)=>sum+BigInt(part.amount),0n)===BigInt(entry.amount),'拆分金額加總須等於原交易金額')
    splits[entry.id]={ amount:entry.amount,currency:entry.currency,parts,updated:stamp() }
  }
  return { splits }
}

export function changeAdvance(state,view,input) {
  const entry=needEntry(view,input.id)
  const aliases=detailAliases(entry)
  const related=Object.values(state.repayments || {}).filter(link=>aliases.includes(link.original))
  const advances=forEntry(state.advances,entry)
  if (input.action==='delete') requireInput(!related.length,'請先解除這筆代墊的還款配對')
  else {
    requireInput(entry.kind==='expense','只有支出可記為代墊')
    requireInput(Array.isArray(input.shares) && input.shares.length>=1 && input.shares.length<=12,'請填寫 1 到 12 位代墊對象')
    const existing=(view.advances.find(row=>row.entry===entry.id)?.people || []).map(person=>person.id)
    const shares=input.shares.map(row=>{
      const name=word(row?.name)
      requireInput(name && name.length<=60 && (!row.id || existing.includes(row.id)),'請輸入有效的代墊對象')
      return { id:row.id || 'share-'+randomUUID(),name,amount:positive(row.amount,entry.currency) }
    })
    requireInput(new Set(shares.map(person=>person.id)).size===shares.length && new Set(shares.map(person=>normalizeRuleText(person.name))).size===shares.length,'代墊對象須使用不同名稱')
    requireInput(shares.reduce((sum,person)=>sum+BigInt(person.amount),0n)<=BigInt(entry.amount),'他人應還金額不可超過原交易金額')
    requireInput(related.every(link=>shares.some(person=>person.id===link.person)) && shares.every(person=>
      related.filter(link=>link.person===person.id).reduce((sum,link)=>sum+BigInt(link.amount),0n)<=BigInt(person.amount)),
    '不能移除已有配對的對象，或把應還金額調到已配對金額以下')
    advances[entry.id]={ amount:entry.amount,currency:entry.currency,shares,updated:stamp() }
  }
  return { advances }
}

export function changeRepayment(state,view,input,today) {
  const repayments={ ...state.repayments }
  if (input.action==='delete') {
    requireInput(Object.hasOwn(repayments,input.id),'找不到還款配對')
    delete repayments[input.id]
    return { repayments }
  }
  const advance=view.advances.find(item=>item.entry===input.original)
  const person=advance?.people.find(item=>item.id===input.person)
  requireInput(person && !advance.invalid && person.remaining>0,'找不到有效的待收代墊')
  let deposit
  let manual
  if (input.mode==='manual') {
    const fields=transactionInput({ title:'代墊還款 · '+person.name,day:input.day,kind:'unclassified',category:'其他支出',amount:input.amount,currency:advance.currency },today,transactionKinds)
    deposit={ ...fields,id:'manual-'+randomUUID() }
    manual={ ...state.manual,[deposit.id]:fields }
  } else deposit=needEntry(view,input.id)
  requireInput(['income','unclassified'].includes(deposit.kind) && deposit.currency===advance.currency &&
    deposit.day>=advance.day && deposit.day<=today && deposit.amount<=person.remaining &&
    !detailAliases(deposit).some(id=>Object.hasOwn(repayments,id)),'還款必須是同幣別的入帳、未配對且不超過待收金額')
  repayments[deposit.id]={ original:advance.entry,person:person.id,amount:deposit.amount,currency:deposit.currency,updated:stamp() }
  return { repayments,...(manual?{ manual }:{}) }
}

export function changeAccountRule(state,input) {
  const accountRules={ ...state.accountRules }
  if (input.id) requireInput(Object.hasOwn(accountRules,input.id),'找不到歸戶規則')
  if (input.action==='delete') {
    requireInput(input.id,'找不到要移除的歸戶規則')
    delete accountRules[input.id]
  } else {
    const { account,enabled }=input
    const name=word(input.name), source=word(input.source), card=word(input.card), template=word(input.template), transfer=word(input.transfer)
    requireInput(name && name.length<=120 && Object.hasOwn(state.accounts || {},account) && typeof enabled==='boolean','請填寫規則名稱與有效帳戶')
    requireInput(Boolean(source || card || template) && (!source || source==='csv' || state.sources.some(item=>item.id===source)) &&
      (!card || /^\d{4}$/.test(card)) && (!template || Object.hasOwn(state.csvTemplates || {},template)) &&
      (!template || !source || source==='csv') && ['', 'out','in'].includes(transfer),'請確認來源、卡片、CSV 範本或轉帳方向')
    accountRules[input.id || 'account-rule-'+randomUUID()]={ name,account,enabled,source,card,template,transfer }
  }
  return { accountRules }
}

export function changeProject(state,input) {
  const projects={ ...state.projects }
  if (input.id) requireInput(Object.hasOwn(projects,input.id),'找不到專案')
  if (input.action==='delete') {
    requireInput(input.id,'找不到要移除的專案')
    delete projects[input.id]
    const transactionLabels=Object.fromEntries(Object.entries(state.transactionLabels || {}).map(([id,entry])=>[
      id,entry.project===input.id?{ ...entry,project:'' }:entry
    ]))
    return { projects,transactionLabels }
  }
  const name=word(input.name), notes=word(input.notes)
  requireInput(name && name.length<=80 && notes.length<=500,'請輸入專案名稱，備註最多 500 字')
  requireInput(!Object.entries(projects).some(([id,item])=>id!==input.id && normalizeRuleText(item.name)===normalizeRuleText(name)),'已有同名專案')
  projects[input.id || 'project-'+randomUUID()]={ name,notes }
  return { projects }
}

export function changeLabels(state,view,input) {
  const entry=needEntry(view,input.id)
  const project=word(input.project)
  requireInput(!project || Object.hasOwn(state.projects || {},project),'找不到這個專案')
  const tags=[...new Map(word(input.tags).split(/[,，、]/).map(value=>value.trim()).filter(Boolean).map(tag=>[normalizeRuleText(tag),tag])).values()]
  requireInput(tags.length<=8 && tags.every(tag=>tag.length<=24),'最多 8 個標籤，每個標籤至多 24 字')
  const transactionLabels=forEntry(state.transactionLabels,entry)
  if (input.action!=='clear') transactionLabels[entry.id]={ project,tags,updated:stamp() }
  return { transactionLabels }
}

export function detachDetails(state,ids) {
  return Object.fromEntries(['splits','advances','repayments','transactionLabels'].map(key=>[
    key,Object.fromEntries(Object.entries(state[key] || {}).filter(([id,row])=>!ids.has(id) && (key!=='repayments' || !ids.has(row.original))))
  ]))
}
