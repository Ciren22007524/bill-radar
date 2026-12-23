import { decorateTransactions } from './transaction-details.js'

export const zones = { TWD: 2, JPY: 0, KRW: 0, USD: 2, EUR: 2, HKD: 2, GBP: 2, CNY: 2, SGD: 2, AUD: 2 }
export const categories = ['餐飲美食', '生活購物', '交通出行', '娛樂訂閱', '居家帳務', '其他支出']

export function localDate(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format(date)
}

export function dateValue(value) {
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:\s+(\d{2}):(\d{2})(?::\d{2})?)?$/.exec(value)
  if (!match) throw new Error('日期欄位缺漏或格式不符')
  const [, y, m, d, h, min] = match
  const day = [y, m.padStart(2, '0'), d.padStart(2, '0')].join('-')
  const parsed = new Date(day)
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== day || Number(h) > 23 || Number(min) > 59) throw new Error('日期欄位無效')
  return { day, time: h ? Date.parse(day + 'T' + h + ':' + min + ':00+08:00') : null }
}

export function money(value, currency) {
  const scale = zones[currency]
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/.exec(String(value ?? '').trim())
  if (scale === undefined || !match || (match[2]?.length ?? 0) > scale) throw new Error('金額或幣別欄位無效')
  const amount = Number(match[1].replaceAll(',','') + (match[2] ?? '').padEnd(scale, '0'))
  if (!Number.isSafeInteger(amount)) throw new Error('金額超出支援範圍')
  return amount
}

export const transactionKinds = ['expense','refund','income','transfer','unclassified']

const field = (fields, ...names) => names.map(name => fields[name]).find(Boolean)
const kindNames = { 消費:'expense', 付款:'expense', 退款:'refund', 入帳:'unclassified', 外部收入:'income', 薪資:'income', 轉帳:'transfer', 自有帳戶互轉:'transfer', 儲值:'transfer', 繳卡費:'transfer', 繳信用卡費:'transfer', 手續費:'expense', 分期:'expense' }
export const notificationKinds = [...Object.keys(kindNames),'帳單']

function transaction(fields, fallback = {}) {
  const lookup = (...keys) => field(fields, ...keys)
  const label = lookup('類型', '交易類型')
  const purpose = lookup('用途', '摘要') || ''
  let kind = kindNames[label]
  const title = lookup('店家', '商家', '交易說明', '說明', '用途') || (kind === 'unclassified' ? '銀行入帳' : '')
  if (kind === 'unclassified' && /薪資|薪轉|外部收入/.test(lookup('用途', '摘要') || '')) kind = 'income'
  if (kind === 'unclassified' && /自有帳戶互轉|錢包儲值|繳卡費|信用卡費/.test(purpose)) kind = 'transfer'
  const billPayment = kind === 'transfer' && /^(繳卡費|繳信用卡費|信用卡繳款|信用卡費)$/.test(purpose || label)
  if (!kind || !title) throw new Error('交易類型或說明缺漏')
  const currency = (lookup('幣別') || fallback.currency || '').toUpperCase()
  const amount = money(lookup('金額', '交易金額', '入帳金額'), currency)
  if (!amount) throw new Error('交易金額必須大於零')
  const category = lookup('分類') || (/咖啡|咖哩|餐|便當/.test(title) ? categories[0] : /捷運|高鐵|台鐵|Uber/i.test(title) ? categories[2] : /Netflix|Spotify|影院/i.test(title) ? categories[3] : '其他支出')
  return {
    ...dateValue(lookup('日期', '交易日期', '交易時間', '入帳日期')),
    kind, title, currency, amount, category: categories.includes(category) ? category : '其他支出',
    card: lookup('卡片末四碼', '卡號末四碼') || fallback.card || '',
    payment: lookup('付款方式') || '',
    reference: lookup('參考號', '交易參考號', '交易序號') || '',
    original: lookup('原交易參考號') || '',
    ...(billPayment ? { billPayment, billPeriod:lookup('帳單期別')?.replace('/', '-') || '' } : {}),
    ...(['手續費','分期'].includes(label) ? { statementType:label } : {})
  }
}

export function parse(body) {
  const [head, ...details] = body.normalize('NFKC').split(/^\s*明細\s*:\s*$/m)
  const fields = Object.fromEntries(head.split(/\r?\n/).flatMap(line => {
    const match = /^\s*([^:]+?)\s*:\s*(.*?)\s*$/.exec(line)
    return match ? [[match[1], match[2]]] : []
  }))
  if (field(fields, '類型', '交易類型') !== '帳單' && !fields['應繳金額']) return { transactions: [transaction(fields)] }
  const period = (fields['帳單期別'] || '').replace('/', '-')
  const card = field(fields, '卡片末四碼', '卡號末四碼')
  const currency = (fields['幣別'] || '').toUpperCase()
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || !/^\d{4}$/.test(card)) throw new Error('帳單期別或卡片末四碼無效')
  const rows = details.join('\n').trim().split(/\r?\n/).filter(Boolean)
  const transactions = rows.map(row => {
    const [date, title, amount, category, reference, kind = '消費', original] = row.split('|').map(v => v.trim())
    return transaction({ 日期:date, 說明:title, 金額:amount, 分類:category, 參考號:reference, 類型:kind, 原交易參考號:original }, { card, currency })
  })
  const start = fields['結帳起日'] ? dateValue(fields['結帳起日']).day : ''
  const end = fields['結帳迄日'] ? dateValue(fields['結帳迄日']).day : ''
  if (Boolean(start) !== Boolean(end) || start > end) throw new Error('帳單涵蓋日期無效')
  return { bill: { period, card, currency, amount: money(fields['應繳金額'], currency), due: dateValue(fields['繳款截止日']).day, coverage: transactions.length ? 'details' : 'total', count: transactions.length, start, end }, transactions }
}

const compatible = (a, b) => a.kind === b.kind && a.currency === b.currency && a.amount === b.amount && (!a.card || !b.card || a.card === b.card)
export const normalizeRuleText = text => text.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()

export function sortedRules(rules = {}) {
  return Object.entries(rules).map(([id,rule])=>({ ...rule, id })).sort((a,b)=>
    a.priority-b.priority || a.created.localeCompare(b.created) || a.id.localeCompare(b.id))
}

const merchant = title => title.toLowerCase().replace(/[\s\p{P}]/gu, '')
const isLocalSource = source => ['manual','csv'].includes(source)
const crossSource = (a,b) => a.source !== b.source && !(isLocalSource(a.source) && isLocalSource(b.source)) &&
  !a.statement && !b.statement && a.payment !== '錢包餘額' && b.payment !== '錢包餘額'
const exact = (a,b) => compatible(a,b) && a.reference && a.reference === b.reference
const similar = (a,b) => compatible(a,b) && merchant(a.title) === merchant(b.title) &&
  (a.time !== null && b.time !== null ? Math.abs(a.time-b.time) <= 5 * 60_000 : a.day === b.day)
const near = (a,b) => similar(a,b) && a.card && a.card === b.card && a.time !== null && b.time !== null

export function putMessage(state, message, parser = parse) {
  let record
  try {
    record = { ...message, status:'ok', parsed: parser(message.body, message) }
  } catch (error) {
    record = { ...message, status:'error', error:error.message }
  }
  state.messages[message.id] = record
  return record
}

export function ledger(state) {
  const bills = new Map()
  const entries = []
  for (const record of Object.values(state.messages).sort((a,b) => a.received.localeCompare(b.received) || a.id.localeCompare(b.id))) {
    if (record.status !== 'ok') continue
    const { bill, transactions } = record.parsed
    if (bill) bills.set([record.source, bill.card,bill.period,bill.currency].join('/'), { ...bill, source:record.source, mail:record.id })
    transactions.forEach((entry,index) => entries.push({ ...entry, id: record.id + ':' + (entry.lineId ?? index), mail:record.id, source:record.source, statement: Boolean(bill) }))
  }

  for (const [id,entry] of Object.entries(state.manual || {})) {
    entries.push({ ...entry, id, mail:'', source:entry.importId?'csv':'manual', statement:false, time:null, payment:'', reference:'', original:'' })
  }

  const notices = entries.filter(entry => !entry.statement)
  const statements = entries.filter(entry => entry.statement && [...bills.values()].some(bill => bill.mail === entry.mail))
  const groups = new Map(notices.map(entry => [entry.id, [entry]]))
  const review = []
  const lookup = new Map(notices.map(entry => [entry.id, entry]))
  const sameReference = (a,b) => crossSource(a,b) && exact(a,b)
  const nearReference = (a,b) => crossSource(a,b) && near(a,b)
  const rejected = (a,b) => state.decisions?.[[a.id,b.id].sort().join('|')] === 'separate'
  const merge = (a,b) => {
    const left = groups.get(a.id), right = groups.get(b.id)
    if (!left || !right) return
    const bankFirst = isLocalSource(a.source) || (!isLocalSource(b.source) && a.card && b.card && state.sources.find(source => source.id === b.source)?.type === 'bank')
    const key = bankFirst ? b.id : a.id
    groups.delete(a.id)
    groups.delete(b.id)
    groups.set(key, bankFirst ? [...right, ...left] : [...left, ...right])
  }

  for (const [pair, choice] of Object.entries(state.decisions || {})) {
    if (choice !== 'merge') continue
    const [a,b] = pair.split('|').map(id => lookup.get(id))
    if (a && b && compatible(a,b) && crossSource(a,b) && groups.get(a.id)?.length === 1 && groups.get(b.id)?.length === 1) merge(a,b)
  }

  for (const predicate of [sameReference, nearReference]) {
    const unpaired = [...groups.values()].filter(group => group.length === 1).flat()
    const neighbors = new Map(unpaired.map(a => [a.id, unpaired.filter(b => a.id !== b.id && !rejected(a,b) && predicate(a,b))]))
    for (const entry of unpaired) {
      const options = neighbors.get(entry.id)
      if (options.length !== 1 || neighbors.get(options[0].id).length !== 1 || entry.id > options[0].id) continue
      if (predicate === nearReference && [entry,options[0]].some(item => unpaired.some(candidate => item.id !== candidate.id && !rejected(item,candidate) && sameReference(item,candidate)))) continue
      merge(entry,options[0])
    }
  }

  const unmatched = [...groups.values()].filter(group => group.length === 1).flat()
  for (const entry of unmatched) {
    const options = unmatched.filter(other => other.id !== entry.id && !rejected(entry,other) && (sameReference(entry,other) || (crossSource(entry,other) && similar(entry,other))))
    if (options.some(other => other.id < entry.id)) continue
    if (options.length) review.push({ type:'duplicate', entry, options })
  }

  const strongStatementMatches=new Set()
  const statementOptions = new Map(statements.map(line => {
    const plausible=notice=>!notice.statement && compatible(line,notice) && line.day===notice.day
    const candidates=[...groups.entries()].filter(([,group])=>group.some(plausible))
    const exactOptions=candidates.filter(([,group])=>group.some(notice=>plausible(notice) && exact(line,notice)))
    const merchantOptions=candidates.filter(([,group])=>group.some(notice=>plausible(notice) && line.card===notice.card &&
      merchant(line.title)===merchant(notice.title)))
    if (exactOptions.length || merchantOptions.length) strongStatementMatches.add(line.id)
    return [line.id,exactOptions.length?exactOptions:merchantOptions.length?merchantOptions:candidates]
  }))
  const covered = new Map()
  const applyEvidence = (line, target) => {
    target[1].push(line)
    if (!covered.has(line.mail)) covered.set(line.mail,new Set())
    covered.get(line.mail).add(target[0])
  }
  for (const line of statements) {
    const decision = state.statementDecisions?.[line.id]
    if (!decision || decision === 'add' || decision === 'ignore') continue
    const selected = statementOptions.get(line.id).find(([key,group]) => !covered.get(line.mail)?.has(key) && group.some(entry => entry.id === decision))
    if (selected) applyEvidence(line,selected)
  }
  for (const line of statements) {
    const decision = state.statementDecisions?.[line.id]
    if (decision === 'ignore') continue
    const allOptions = statementOptions.get(line.id)
    if (allOptions.some(([,group]) => group.includes(line))) continue
    const options = allOptions.filter(([key]) => !covered.get(line.mail)?.has(key))
    if (decision === 'add' || (!decision && !allOptions.length)) {
      groups.set(line.id,[line])
      continue
    }
    const unique = strongStatementMatches.has(line.id) && options.length === 1 && statements.filter(candidate => candidate.mail === line.mail &&
      strongStatementMatches.has(candidate.id) &&
      !state.statementDecisions?.[candidate.id] && statementOptions.get(candidate.id).some(([key]) => key === options[0][0])).length === 1
    if (unique && !decision) applyEvidence(line,options[0])
    else review.push({ type:'statement', entry:line, options:options.map(([,group]) => group[0]) })
  }

  const flagged = new Set(review.flatMap(item => [item.entry.id, ...item.options.map(option => option.id)]))
  const rules = sortedRules(state.categoryRules).filter(rule=>rule.enabled)
    .map(rule=>({ ...rule, matchText:normalizeRuleText(rule.keyword) }))
  const transactions = [...groups.values()].map(group => {
    const entry = {
      ...group[0],
      evidence:group.map(item => ({ id:item.mail || item.id, entryId:item.id, source:item.source, statement:item.statement, ...(item.card?{ card:item.card }:{}), ...(item.templateId?{ templateId:item.templateId }:{}) })),
      flagged:group.some(item => flagged.has(item.id))
    }
    if (entry.kind === 'unclassified' && state.classifications?.[entry.id]) entry.kind = state.classifications[entry.id]
    if (!isLocalSource(entry.source) && ['expense','refund'].includes(entry.kind)) {
      const rule = rules.find(item=>group.some(evidence=>{
        if (isLocalSource(evidence.source) || (item.source && item.source!==evidence.source)) return false
        const text=normalizeRuleText(evidence.title)
        return item.mode==='exact' ? text===item.matchText : text.includes(item.matchText)
      }))
      if (rule) {
        entry.categoryRule={ id:rule.id, original:entry.category }
        entry.category=rule.category
      }
    }
    const edit = group.map(item => state.edits?.[item.id]).filter(Boolean).sort((a,b) => b.updated.localeCompare(a.updated))[0]
    if (edit) {
      entry.correction = Object.fromEntries(Object.keys(edit.fields).map(key => [key,entry[key]]))
      Object.assign(entry,edit.fields)
    }
    return entry
  })
  for (const entry of transactions.filter(item => item.kind === 'refund' && item.original)) {
    const actual = groups.get(entry.id)[0]
    const originals = transactions.filter(item => groups.get(item.id).some(evidence => evidence.kind === 'expense' &&
      evidence.currency === actual.currency && evidence.day <= actual.day && (!actual.card || !evidence.card || actual.card === evidence.card) &&
      evidence.reference === actual.original))
    if (originals.length === 1) {
      entry.originalId = originals[0].id
      delete entry.categoryRule
      if (Object.hasOwn(entry.correction || {},'category')) entry.correction.category = originals[0].category
      else entry.category = originals[0].category
    }
  }
  const advances = decorateTransactions(transactions,state)
  for (const entry of transactions) if (entry.kind==='unclassified') review.push({ type:'classification', entry, options:[] })
  transactions.sort((a,b) => b.day.localeCompare(a.day) || (b.time || 0)-(a.time || 0))
  const statementsByMail = Map.groupBy(statements,entry => entry.mail)
  const orderedBills = [...bills.values()].sort((a,b) => b.period.localeCompare(a.period))
  for (const bill of orderedBills) {
    const rows = statementsByMail.get(bill.mail) || []
    const billKey = [bill.source,bill.card,bill.period,bill.currency].join('/')
    bill.key = billKey
    if (!rows.length) continue
    const linked = new Map(transactions.flatMap(entry => entry.evidence.filter(item => item.statement && item.id === bill.mail).map(item => [item.entryId,entry.id])))
    const net = rows.reduce((sum,row) => sum + (row.kind === 'expense' ? row.amount : row.kind === 'refund' ? -row.amount : 0),0)
    bill.reconciliation = {
      net, difference:bill.amount-net,
      rows:rows.map(row => {
        const decision=state.statementDecisions?.[row.id]
        const transactionId=linked.get(row.id)
        const status=decision==='ignore'?'ignored':!transactionId?'review':transactionId===row.id?'backfilled':'matched'
        return { id:row.id,day:row.day,title:row.title,kind:row.kind,amount:row.amount,type:row.statementType || '',transactionId,status,
          ...(decision?{ reviewed:true }:{}) }
      }),
      unmatched:bill.start ? transactions.filter(entry => entry.day >= bill.start && entry.day <= bill.end && entry.currency === bill.currency &&
        entry.card === bill.card && ['expense','refund'].includes(entry.kind) && entry.evidence.some(item => !item.statement && (item.source === bill.source || isLocalSource(item.source))) &&
        !entry.evidence.some(item => item.statement && item.id === bill.mail)).map(({ id, day, title, amount, kind }) => ({ id,day,title,amount,kind })) : []
    }
  }
  return { transactions, bills:orderedBills, review, advances }
}
