import { annualSummary } from './reporting.js'

const icons = {
  radar:'<path d="M12 2a10 10 0 1 0 10 10M12 6a6 6 0 1 0 6 6m-6 0 8-8"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="20" cy="4" r="1.5" fill="currentColor" stroke="none"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9M10 21h4"/>',
  chart:'<path d="M3 3v17h18M8 15l4-4 3 2 5-6"/><circle cx="20" cy="7" r="1" fill="currentColor" stroke="none"/>',
  dashboard:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  transactions:'<path d="M21 7H3m4-4L3 7l4 4m-4 6h18m-4-4 4 4-4 4"/>',
  bill:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-3.5-2-3.5 2-3.5-2L5 21V4a1 1 0 0 1 1-1Z"/><path d="M9 8h6m-6 4h6"/>',
  sources:'<path d="M10 13a4 4 0 0 0 6 .4l4-4a4 4 0 0 0-5.7-5.7L12 6m0 12-2.3 2.3A4 4 0 0 1 4 14.6l4-4a4 4 0 0 1 6 .4"/>',
  inbox:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  refresh:'<path d="M20 7v5h-5m5 0a8 8 0 1 0-2.3 5.7"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  left:'<path d="m15 18-6-6 6-6"/>',
  right:'<path d="m9 18 6-6-6-6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  diagonal:'<path d="M7 17 17 7M7 7h10v10"/>',
  income:'<path d="M6 6l12 12M6 18h12V6"/>',
  wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M21 10h-5a2.5 2.5 0 0 0 0 5h5"/><path d="M16 12.5h.01"/>',
  credit:'<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  coffee:'<path d="M3 8h13v5a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Zm13 1h2a2 2 0 1 1 0 4h-2M2 21h18M7 3v2m5-2v2"/>',
  shop:'<path d="M5 7h14l2 14H3L5 7Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
  transit:'<path d="M5 17v-4l2-6h10l2 6v4M5 13h14M5 17h14M7 17v2m10-2v2M8 15h.01m8 0h.01"/>',
  music:'<path d="M9 18V5l11-2v13M9 14l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  home:'<path d="m3 11 9-8 9 8m-2-2v11H5V9m4 11v-6h6v6"/>',
  dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  warning:'<path d="M10.4 4.5a1.8 1.8 0 0 1 3.2 0L21 18a1.6 1.6 0 0 1-1.4 2.4H4.4A1.6 1.6 0 0 1 3 18zM12 9v4m0 3h.01"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  shield:'<path d="M12 22c4-2 8-5 8-11V5l-8-3-8 3v6c0 6 4 9 8 11Z"/><path d="m9 12 2 2 4-4"/>'
}
const icon = (name,size=20) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.dots)+'</svg>'
const esc = (value='') => String(value).replace(/[&<>"']/g, character => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[character])
const nav = [['overview','總覽','dashboard'],['transactions','交易紀錄','transactions'],['bills','信用卡帳單','bill'],['recurring','固定支出','clock'],['reports','預算與趨勢','chart'],['sources','來源與同步','sources']]
const kinds = { expense:'支出', refund:'退款', income:'收入', transfer:'轉帳', unclassified:'待分類' }
const categories = [
  ['餐飲美食','#7156e9','coffee','lilac'],['生活購物','#9f87f4','shop','pink'],['交通出行','#507ce5','transit','blue'],
  ['娛樂訂閱','#38b8a1','music','mint'],['居家帳務','#f3ac5e','home','peach'],['其他支出','#a3acbe','dots','slate']
]
const app = document.querySelector('#app')
const dialog = document.querySelector('#dialog')
let advancedSearch, csvPreview, csvFile, deviceEnabled=false
let model, month, currency = 'TWD', filter = 'all', search = '', busy = false, toastTimeout, focusReturn
const secondaryPages = [['alerts','通知中心'],['installments','分期付款預測'],['accounts','帳戶餘額'],['closing','月底結帳'],['cashflow','現金流與目標'],['balance-checks','帳戶餘額核對'],['annual','年度報表'],['advances','代墊還款'],['projects','專案與標籤'],['wealth','資產負債與淨值'],['exchange-report','年度匯率換算'],['schedules','週期現金流'],['source-tools','來源設定與試解析']]
const page = () => [...nav,...secondaryPages].find(([id]) => location.hash === '#' + id)?.[0] || 'overview'
const current = () => model.today.slice(0,7)
const isLocalTransaction = entry => ['manual','csv'].includes(entry.source)
const sourceName = id => id==='manual'?'手動補登':id==='csv'?'CSV 匯入':model.sources.find(source => source.id === id)?.name || id
const scale = code => ['JPY','KRW'].includes(code) ? 1 : 100
const money = (amount,code=currency) => new Intl.NumberFormat('zh-TW',{ maximumFractionDigits:2 }).format(Math.abs(amount)/scale(code))
const signedMoney = (amount,code=currency) => (amount<0?'−':'')+money(amount,code)
const tag = code => code === 'TWD' ? 'NT$' : code
const fullMoney = (amount,code=currency) => (amount<0?'−':'')+tag(code)+' '+money(amount,code)
const prettyMonth = value => { const [year,m] = value.split('-'); return year+' 年 '+Number(m)+' 月' }
const prettyDay = value => { const [,m,d] = value.split('-'); return Number(m)+'月'+Number(d)+'日' }
const syncDate = value => value ? new Intl.DateTimeFormat('zh-TW',{ timeZone:'Asia/Taipei', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(new Date(value)) : '尚未同步'
const link = (id,label) => '<a class="text-link" href="#'+id+'">'+label+icon('arrow',16)+'</a>'
const brand = () => '<a class="brand" href="#overview"><span class="brand-mark">'+icon('radar',25)+'</span><span><strong>帳單雷達</strong><small>Bill Radar</small></span></a>'
function navigation() {
  return '<aside class="sidebar">'+brand()+'<span class="nav-label">工作區</span><nav aria-label="主選單">'+nav.map(([id,label,glyph]) =>
    '<a href="#'+id+'" '+(page()===id?'class="active" aria-current="page"':'')+'>'+icon(glyph,19)+'<span>'+label+'</span>'+(id==='sources' && problemCount() ? '<i class="nav-dot"></i>' : '')+'</a>'
  ).join('')+'</nav><div class="sidebar-bottom"><div class="identity"><span class="avatar">BR</span><span><strong>我的工作區</strong><small>'+ (model.demo?'示範模式':'私人帳務') +'</small></span>'+icon(model.demo?'shield':'check',16)+'</div></div></aside>'
}
const problemCount = () => model.review.length + model.sources.reduce((sum,source) => sum+source.failures.length+Number(Boolean(source.error)),0)
function header() {
  const active = page()
  const [,title] = [...nav,...secondaryPages].find(([id]) => id===active)
  const description = { overview:'掌握每月收支、帳單與同步狀態。', transactions:'查詢交易明細與來源通知。', bills:'查看繳款進度、到期提醒與帳單對帳明細。', recurring:'追蹤訂閱、固定扣款和最近一次金額變動。', reports:'查看各分類預算與近六個月收支。', sources:'查看信箱連線、涵蓋範圍與待核對項目。', alerts:'查看預算、帳單到期與來源異常提醒。', installments:'查看每期金額、剩餘期數與未來六個月應計金額。', accounts:'設定期初餘額、歸戶交易與配對轉帳。', closing:'核對各月的帳務問題與結帳進度。', cashflow:'查看未來 90 天的已知收付及儲蓄進度。', 'balance-checks':'比較實際餘額和帳簿估算，追查未歸戶交易。', annual:'比較全年逐月收支與分類支出。', advances:'查看自己負擔、已收與待收金額。', projects:'跨月彙整旅遊、搬家或其他活動的交易。', wealth:'比較帳戶、手動估值、待繳帳單與歷史淨值。', 'exchange-report':'依交易日匯率統一檢視年度收支。', schedules:'將每月收入與固定扣款納入現金流預估。', 'source-tools':'測試郵件格式、調整來源規則與查看同步結果。' }[active]
  return '<header class="page-header"><div><div class="eyebrow"><span></span><span class="desktop-eyebrow">個人財務</span><span class="mobile-eyebrow">帳單雷達</span></div><h1>'+title+'</h1><p>'+description+'</p></div><div class="header-actions">'+
    (['overview','reports','closing'].includes(active) || (active==='transactions' && !advancedSearch) ? monthControls() : '')+
    (active==='transactions'?actionButton('new-transaction','補登交易','',true):active==='recurring'?actionButton('new-subscription','新增固定支出','',true):'')+
    (active==='installments'?actionButton('new-installment','新增分期','',true):active==='accounts'?actionButton('new-account','新增帳戶','',true):active==='balance-checks' && model.accounts.accounts.length?actionButton('new-balance-check','新增核對','',true):'')+
    (active==='alerts'?'':alertShortcut())+
    (!model.connected || model.gmailReauthorize?'<a class="button primary" href="/auth/google">'+(model.connected?'重新授權 Gmail':'連線 Gmail')+'</a>':
      model.gmailNeedsPreview?actionButton('gmail-trial','開始 Gmail 試跑','',true):
      '<button type="button" class="button sync-button" data-action="sync" '+(busy?'disabled aria-busy="true"':'')+'>'+icon('refresh',17)+'<span>'+(busy?'同步中…':'立即同步')+'</span></button>')+'</div></header>'
}
function monthControls() {
  const currencies = page()==='closing'?[]:page()==='reports' ? model.currencies :
    [...new Set(['TWD',currency,...model.transactions.map(entry=>entry.currency)])]
  return (currencies.length>1?'<select class="button currency" aria-label="統計幣別" id="currency">'+currencies.map(code=>'<option '+(code===currency?'selected':'')+'>'+esc(code)+'</option>').join('')+'</select>':'')+
    '<div class="month-control"><button data-action="prev" aria-label="上個月">'+icon('left',16)+'</button><label class="month-label" title="選擇月份">'+icon('calendar',17)+'<span>'+prettyMonth(month)+'</span><input type="month" aria-label="選擇月份" id="month" value="'+month+'" max="'+current()+'"></label><button data-action="next" aria-label="下個月" '+(month>=current()?'disabled':'')+'>'+icon('right',16)+'</button></div>'
}
const monthRows = () => model.transactions.filter(entry=>entry.day.startsWith(month) && entry.currency===currency)
const reportFor = (period=month) => model.reports[period+'/'+currency] || { income:0, expense:0, balance:0, count:0, amounts:{}, budgets:{} }
function monthSummary() {
  const summary=reportFor()
  return { ...summary, amounts:new Map(Object.entries(summary.amounts)) }
}
function hero(summary) {
  return '<section class="hero" aria-label="每月收支"><div class="radar-art"><i></i><i></i><i></i><i></i><span class="sweep"></span><b></b><b></b><b></b><b></b></div><div class="hero-content"><div class="hero-caption">'+icon('wallet',18)+'<span>'+ (month===current()?'本月收支結餘':'當月收支結餘') +'</span></div><div class="hero-amount"><small>'+tag(currency)+'</small> '+signedMoney(summary.balance)+'</div><div class="hero-stats"><div><span class="stat-icon incoming">'+icon('income',17)+'</span><span><small>收入</small><strong>'+fullMoney(summary.income)+'</strong></span></div><div><span class="stat-icon outgoing">'+icon('diagonal',17)+'</span><span><small>支出</small><strong>'+fullMoney(summary.expense)+'</strong></span></div></div></div><span class="hero-currency">'+currency+'</span></section>'
}
function spending(summary) {
  const entries = categories.map(category=>[...category,summary.amounts.get(category[0])||0]).filter(item=>item[4]!==0).sort((a,b)=>b[4]-a[4])
  const positive = entries.reduce((sum,item)=>sum+Math.max(0,item[4]),0)
  let offset = 0
  const stops = entries.filter(item=>item[4]>0).flatMap(item=>{
    const start=offset
    offset+=item[4]/positive*100
    return [item[1]+' '+start+'% '+offset+'%']
  }).join(',')
  return '<section class="panel spending"><div class="panel-head"><div><h2>分類支出</h2><p>'+ (month===current()?'本月':'當月') +'各類別淨支出</p></div>'+link('reports','預算與趨勢')+'</div>'+
    (entries.length?'<div class="spending-body"><div class="donut" '+(stops?'style="--chart:conic-gradient('+stops+')"':'')+' role="img" aria-label="分類支出環形圖"><div><small>總支出</small><strong>'+signedMoney(summary.expense)+'</strong><span>'+currency+'</span></div></div><ul class="legend">'+entries.map(([name,color,,,amount])=>'<li><i style="background:'+color+'"></i><span>'+name+'</span><strong>'+signedMoney(amount)+'</strong><small>'+ (positive && amount>0 ? Math.round(amount/positive*100)+'%' : '—') +'</small></li>').join('')+'</ul></div>':blank('wallet','沒有支出資料','這個月份目前沒有符合幣別的支出。'))+'</section>'
}
const cardName = bill => model.sources.find(source=>source.id===bill.source)?.cardName || sourceName(bill.source)
const latestBills = () => model.bills.filter((bill,index,all)=>all.findIndex(other=>other.card===bill.card && other.source===bill.source && other.currency===bill.currency)===index)
const paymentLabel = bill => ({ paid:'已繳', 'no-due':'無須繳款', overdue:'已過截止日', soon:'即將到期', pending:'待繳' })[bill.paymentStatus.state]
function dueLabel(bill) {
  const { state, days } = bill.paymentStatus
  return ['paid','no-due','overdue'].includes(state)?paymentLabel(bill):days===0?'今日截止':'剩 '+days+' 天'
}
function upcoming() {
  const priorities = { soon:0, pending:1, overdue:2, paid:3, 'no-due':4 }
  const bill = latestBills().sort((a,b)=>priorities[a.paymentStatus.state]-priorities[b.paymentStatus.state]||a.due.localeCompare(b.due))[0]
  return '<section class="panel upcoming"><div class="panel-head"><div><h2>近期帳單</h2><p>信用卡應繳資訊與繳款狀態</p></div>'+link('bills','查看帳單')+'</div>'+
   (bill?'<button class="bill-preview" data-action="bill" data-id="'+esc(bill.mail)+'"><span class="bill-card-icon">'+icon('credit',22)+'</span><span class="bill-identity"><strong>'+esc(cardName(bill))+'</strong><small>•••• '+esc(bill.card)+' <i></i> '+prettyMonth(bill.period)+'期</small></span><span class="bill-amount-label">本期應繳</span><strong class="bill-amount"><small>'+tag(bill.currency)+'</small> '+money(bill.amount,bill.currency)+'</strong><span class="bill-due">'+icon('calendar',15)+prettyDay(bill.due)+' 截止 <em class="payment-'+bill.paymentStatus.state+'">'+dueLabel(bill)+'</em></span></button>':blank('bill','尚無帳單','收到電子帳單後會在這裡顯示。'))+'</section>'
}

function blank(glyph,title,description) {
  return '<div class="empty"><span>'+icon(glyph,22)+'</span><strong>'+title+'</strong><small>'+description+'</small></div>'
}
function transactionRow(entry) {
  const cat = categories.find(([name])=>name===entry.category)||categories[5]
  const details = entry.split?'已拆分':entry.kind==='expense'||entry.kind==='refund' ? entry.category : typeName(entry)
  const glyph = ['expense','refund'].includes(entry.kind)?cat[2]:entry.kind==='income'?'income':entry.kind==='transfer'?'transactions':'warning'
  const tone = entry.kind==='income'?'mint':entry.kind==='transfer'?'slate':entry.kind==='unclassified'?'peach':cat[3]
  const positive = ['income','refund'].includes(entry.kind)
  return '<button type="button" class="transaction-row" data-action="transaction" data-id="'+esc(entry.id)+'"><span class="transaction-icon '+tone+'">'+icon(glyph,20)+'</span><span class="transaction-info"><strong>'+esc(entry.title)+'</strong><small>'+details+' <i></i> '+esc(sourceName(entry.source))+(entry.flagged?' <em class="row-flag">待核對</em>':entry.correction?' <em class="row-edit">已更正</em>':'')+'</small></span><span class="transaction-date">'+(advancedSearch && page()==='transactions'?entry.day:prettyDay(entry.day))+'</span><strong class="transaction-value '+(positive?'value-positive':'')+'">'+
    (positive?'+':entry.kind==='expense'?'−':'')+fullMoney(entry.amount,entry.currency)+'</strong>'+icon('right',16)+'</button>'
}
function recent() {
  const entries = monthRows().slice(0,5)
  return '<section class="panel recent"><div class="panel-head"><div><h2>最近交易</h2><p>依交易日期排序</p></div>'+link('transactions','全部交易')+'</div>'+
    (entries.length?'<div class="transaction-list">'+entries.map(transactionRow).join('')+'</div>':blank('transactions','目前沒有交易','收到交易通知後會自動更新。'))+'</section>'
}
function sourceRow(source,full=false) {
  const review = model.review.filter(item=>[item.entry,...item.options].some(entry=>entry.source===source.id)).length
  return '<div class="source-row"><span class="source-icon '+(source.type==='wallet'?'wallet-source':'bank-source')+'">'+esc(source.initial||source.name.slice(0,1))+'</span><div class="source-info"><strong>'+esc(source.name)+'</strong><small>'+esc(source.coverage || (source.type==='bank'?'信用卡與入帳通知':'電子支付通知'))+'</small></div><span class="source-status '+(source.error||source.failures.length?'error':'')+'"><i></i>'+(!source.enabled?'已暫停':source.error?'連線異常':source.failures.length?'解析異常':source.lastSync?'同步正常':'尚未同步')+'</span></div>'+
    (full?'<div class="source-meta">'+icon('clock',16)+' 最後成功同步　'+syncDate(source.lastSync)+(review?' <span>'+review+' 筆待核對</span>':'')+'</div>':'')
}
function statuses() {
  const last = model.sources.map(source=>source.lastSync).filter(Boolean).sort().at(-1)
  const issues = problemCount()
  return '<section class="panel sources"><div class="panel-head"><div><h2>來源與同步</h2><p>財務通知涵蓋範圍</p></div>'+link('sources','管理來源')+'</div><div class="source-list">'+
    model.sources.map(source=>sourceRow(source)).join('')+'</div><div class="sync-note">'+icon('clock',16)+'<span>'+(last?'最近同步 '+syncDate(last):'尚未同步')+'</span><span>'+syncStatusText()+'</span></div>'+
    (issues?'<a class="review-banner" href="#sources">'+icon('warning',17)+'<span>'+issues+' 個項目需要處理</span>'+icon('right',16)+'</a>':'')+'</section>'
}
function overview() {
  const summary = monthSummary()
  return hero(summary)+'<div class="overview-tools">'+link('accounts','帳戶餘額')+link('closing','月底結帳')+link('cashflow','現金流與目標')+link('advances','代墊還款')+link('projects','專案與標籤')+link('wealth','資產負債與淨值')+'</div><div class="content-grid">'+spending(summary)+upcoming()+recent()+statuses()+'</div>'
}
const batchSelection=new Set()
let batchMode=false
const batchLabels={ category:'批次分類',account:'批次歸戶' }

function batchControls() {
  if (!batchMode) return '<div id="batch-controls"></div>'
  const hasSelection=batchSelection.size>0
  return '<div id="batch-controls" class="batch-controls"><strong aria-live="polite">已選 '+batchSelection.size+' 筆</strong>'+
    actionButton('batch-select-all','選取目前結果')+
    (hasSelection?actionButton('batch-category','批次分類')+actionButton('batch-account','批次歸戶','',true):'')+
    actionButton('batch-toggle','完成選取')+'</div>'
}

function updateBatchControls() {
  const controls=document.querySelector('#batch-controls')
  if (controls) controls.outerHTML=batchControls()
}

function batchRows(entries) {
  return entries.map(entry=>batchMode?'<div class="batch-row"><input type="checkbox" class="batch-select" value="'+esc(entry.id)+'" aria-label="選取 '+esc(entry.title)+'" '+
    (batchSelection.has(entry.id)?'checked':'')+'>'+transactionRow(entry)+'</div>':transactionRow(entry)).join('')
}

function batchHistory() {
  if (!model.batchOperations.length) return ''
  return '<details class="batch-history"><summary>批次操作紀錄</summary>'+model.batchOperations.map(item=>'<div class="statement-row import-history-row"><span><strong>'+
    esc(batchLabels[item.operation])+' · '+item.count+' 筆</strong><small>'+syncDate(item.created)+(item.undone?' · 已撤銷':'')+'</small></span>'+
    (item.undone?'':actionButton('batch-undo','撤銷批次',item.id))+'</div>').join('')+'</details>'
}

function batchForm(operation) {
  const entries=model.transactions.filter(entry=>batchSelection.has(entry.id))
  if (!entries.length) return
  if (operation==='category' && entries.some(entry=>!['expense','refund'].includes(entry.kind) || entry.split)) {
    notify('批次分類只支援未拆分的支出與退款')
    return
  }
  if (operation==='account' && entries.some(entry=>entry.kind==='unclassified')) {
    notify('請先確認所選入帳的交易類型')
    return
  }
  const accounts=model.accounts.accounts.filter(account=>entries.every(entry=>entry.currency===account.currency && entry.day>=account.opened))
  const hasTransfer=entries.some(entry=>entry.kind==='transfer')
  const values=operation==='category'?
    selection('category','套用分類',model.categories.map(item=>[item,item]),'其他支出'):
    '<label><span>套用帳戶</span><select name="account">'+renderOptions([['','清除手動歸屬，依規則判斷'],...accounts.map(item=>[item.id,item.name])],accounts[0]?.id||'')+'</select></label>'+
    (hasTransfer?selection('direction','所選轉帳方向',[['out','轉出'],['in','轉入']],'out'):'')
  dialogContent(batchLabels[operation],'<p>將套用到 '+entries.length+' 筆所選交易。可在批次操作紀錄撤銷。</p>'+
    (operation==='account' && !accounts.length?'<p class="coverage-note">沒有與全部所選交易相容的帳戶，可改選交易或清除歸屬。</p>':'')+
    '<form class="editor" data-form="transaction-batch" data-operation="'+operation+'">'+values+
    '<div class="dialog-actions">'+submitLabel('確認套用')+'</div></form>')
}

const balanceLabel = check => check.difference===0?'餘額相符':'差額 '+fullMoney(check.difference,check.currency)

function balanceChecksPage() {
  const checks=model.accounts.checks
  const rows=checks.map(check=>{
    const account=model.accounts.accounts.find(item=>item.id===check.account)
    if (!account) return ''
    return '<button type="button" class="account-card" data-action="show-balance-check" data-id="'+esc(check.id)+'">'+
      '<span class="transaction-icon '+(check.difference?'peach':'mint')+'">'+icon(check.difference?'warning':'check',18)+'</span>'+
      '<span><strong>'+esc(account.name)+'</strong><small>'+asDate(check.day)+' · 銀行或帳戶餘額 '+fullMoney(check.observed,account.currency)+'</small></span>'+
      '<span class="account-balance">'+esc(balanceLabel({ ...check,currency:account.currency }))+'</span></button>'
  }).join('')
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>餘額核對紀錄</h2><p>用同一天的日終帳戶餘額比較帳簿。</p></div>'+link('accounts','返回帳戶')+'</div>'+
    (rows||blank('check','尚無餘額核對紀錄',model.accounts.accounts.length?'新增實際餘額即可比較差額。':'先建立帳戶，再輸入實際餘額。'))+'</section>'
}

function balanceCheckForm(id='',currentAccount='') {
  const check=model.accounts.checks.find(row=>row.id===id)
  if (id && !check) return
  const account=model.accounts.accounts.find(row=>row.id===(check?.account||currentAccount)) || model.accounts.accounts[0]
  if (!account) return
  const code=account.currency
  dialogContent(check?'編輯餘額核對':'新增餘額核對','<form class="editor" data-form="balance-check" data-id="'+esc(id)+'"><div class="editor-grid">'+
    (check?'<p>'+esc(account.name)+' · '+code+'</p>':'<label><span>核對帳戶</span><select id="balance-account" name="account">'+renderOptions(model.accounts.accounts.map(item=>[item.id,item.name+' · '+item.currency]),account.id)+'</select></label>')+
    formInput('day','日終餘額日期',check?.day||model.today,'type="date" min="'+account.opened+'" max="'+model.today+'" required')+
    formInput('observed','實際餘額（'+code+'）',fieldMoney(check?.observed,code),'inputmode="decimal" maxlength="24" required')+
    '</div><label><span>核對備註</span><textarea name="notes" rows="3" maxlength="1000">'+esc(check?.notes||'')+'</textarea></label>'+
    '<p>差額等於實際餘額減去當日帳簿估算。儲存核對不會調整帳戶餘額。</p><div class="dialog-actions">'+
    (check?actionButton('delete-balance-check','移除核對',id):'')+submitLabel('儲存核對')+'</div></form>')
}

function showBalanceCheck(id) {
  const check=model.accounts.checks.find(row=>row.id===id)
  const account=check && model.accounts.accounts.find(row=>row.id===check.account)
  if (!account) return
  const code=account.currency
  const candidates=check.candidates.slice(0,12).map(key=>model.transactions.find(entry=>entry.id===key)).filter(Boolean)
  dialogContent(account.name+' · 餘額核對',kv([['日終餘額日期',check.day],['實際餘額',fullMoney(check.observed,code)],
    ['帳簿估算',fullMoney(check.estimated,code)],['差額',fullMoney(check.difference,code)],...(check.notes?[['備註',check.notes]]:[])])+
    '<h3>同期未歸戶交易</h3><p>'+check.candidates.length+' 筆同幣別交易，可能屬於此帳戶或其他帳戶。</p>'+
    (candidates.length?candidates.map(transactionRow).join(''):'')+
    '<div class="dialog-actions">'+(check.candidates.length>12?link('transactions','查看交易'):'')+
    actionButton('edit-balance-check','編輯核對',id,true)+'</div>')
}

let annualYear
function annualPage() {
  const currentYear=model.today.slice(0,4)
  const year=annualYear || currentYear
  const years=[...new Set([currentYear,...Object.keys(model.reports).map(key=>key.slice(0,4))])].filter(item=>item<=currentYear).sort().reverse()
  const { months,totals }=annualSummary(model.reports,year,currency)
  const labels=[['income','總收入'],['expense','淨支出'],['balance','收支結餘']]
  const rows=months.map(row=>'<tr><th scope="row">'+
    (row.month<=current()?'<button type="button" class="annual-month" data-action="annual-month" data-id="'+row.month+'">'+Number(row.month.slice(5))+' 月</button>':Number(row.month.slice(5))+' 月')+
    '</th>'+labels.map(([field])=>'<td>'+ (row.count?fullMoney(row[field]):'—') +'</td>').join('')+'</tr>').join('')
  const categoriesInYear=categories.map(category=>[...category,totals.amounts[category[0]] || 0]).filter(item=>item[4]!==0).sort((a,b)=>b[4]-a[4])
  const positive=categoriesInYear.reduce((sum,item)=>sum+Math.max(0,item[4]),0)
  const bars=categoriesInYear.map(([label,color,glyph,tone,amount])=>'<div class="budget-row annual-category"><span class="transaction-icon '+tone+'">'+icon(glyph,18)+'</span>'+
    '<span class="budget-body"><strong>'+label+'</strong><span class="budget-rail" aria-hidden="true"><i style="--progress:'+
    (positive?Math.max(0,amount)/positive*100:0)+'%;--budget-color:'+color+'"></i></span></span><strong>'+fullMoney(amount)+'</strong></div>').join('')
  return '<div class="annual-layout"><section class="panel main-panel annual-summary"><div class="panel-head"><div><h2>'+year+' 年收支</h2><p>'+totals.count+' 筆收支紀錄 · '+currency+'</p></div>'+
    '<div class="section-actions">'+link('exchange-report','多幣別換算')+'<a class="button" href="/api/annual.csv?year='+year+'&amp;currency='+currency+'" download>下載年度 CSV</a></div></div>'+
    '<div class="section-actions annual-pickers"><label><span>年度</span><select id="annual-year" class="button" aria-label="年度">'+renderOptions(years.map(item=>[item,item+' 年']),year)+'</select></label>'+
    '<label><span>幣別</span><select id="annual-currency" class="button" aria-label="幣別">'+renderOptions(model.currencies.map(item=>[item,item]),currency)+'</select></label></div>'+
    '<dl class="trend-metrics">'+labels.map(([field,label])=>'<div><dt>'+label+'</dt><dd>'+fullMoney(totals[field])+'</dd></div>').join('')+'</dl></section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>逐月比較</h2><p>點選月份查看明細。</p></div>'+link('reports','月度趨勢')+'</div>'+
    '<table class="annual-table"><thead><tr><th scope="col">月份</th>'+labels.map(([,label])=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>年度分類支出</h2><p>退款沖減退款月份對應的分類。</p></div><span class="minor-icon">'+icon('chart',19)+'</span></div>'+
    (bars||blank('wallet','沒有分類支出','選擇其他年度或幣別查看。'))+'</section></div>'
}

const normalizedSearch = value => String(value || '').normalize('NFKC').toLowerCase().trim()

function filterTransactions() {
  const start=advancedSearch
  const bound=value=>{
    if (!value) return null
    const [major,fraction='']=value.split('.')
    return BigInt(major+fraction.padEnd(2,'0'))
  }
  const min=bound(start?.min), max=bound(start?.max)
  const matching=start?model.transactions.filter(entry=>{
    if ((start.from && entry.day<start.from) || (start.to && entry.day>start.to) ||
        (start.currency && entry.currency!==start.currency) || (start.category && !((entry.split?.parts || entry.repayment?.parts)?.map(part=>part.category) || [entry.category]).includes(start.category))) return false
    if (start.source && !entry.evidence.some(item=>item.source===start.source)) return false
    if (start.project && entry.project!==start.project) return false
    if (normalizedSearch(start.tag) && !(entry.tags || []).some(tag=>normalizedSearch(tag).includes(normalizedSearch(start.tag)))) return false
    const amount=BigInt(entry.amount)*(scale(entry.currency)===1?100n:1n)
    return (min===null || amount>=min) && (max===null || amount<=max)
  }):monthRows()
  const term=normalizedSearch(search)
  return matching.filter(entry=>(filter==='all'||(entry.repayment?'repayment':entry.kind)===filter) && (!term ||
    [entry.title,entry.category,entry.reference,projectName(entry.project),...(entry.tags || []),...entry.evidence.map(item=>sourceName(item.source))].some(value=>normalizedSearch(value).includes(term))))
}

function searchTotals(entries) {
  if (!advancedSearch || !entries.length) return '<div id="search-totals"></div>'
  const groups=Map.groupBy(entries,entry=>entry.currency)
  return '<dl class="search-totals" id="search-totals">'+[...groups].map(([code,rows])=>{
    let income=0,expense=0
    for (const row of rows) {
      if (row.kind==='income' && !row.repayment) income+=row.amount
      if (row.kind==='expense') expense+=row.amount
      if (row.kind==='refund' || row.repayment) expense-=row.amount
    }
    return '<div><dt>'+code+'</dt><dd>收入 '+fullMoney(income,code)+' · 淨支出 '+fullMoney(expense,code)+'</dd></div>'
  }).join('')+'</dl>'
}

function transactionPage() {
  const entries=filterTransactions()
  const title=advancedSearch?(advancedSearch.project?esc(projectName(advancedSearch.project))+' · 專案交易':'跨月交易搜尋'):prettyMonth(month)+'交易'
  const range=advancedSearch && (advancedSearch.from||advancedSearch.to)?
    '<p class="coverage-note">日期 '+esc(advancedSearch.from||'不限')+' 至 '+esc(advancedSearch.to||'不限')+'</p>':''
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>'+title+'</h2><p id="result-count">'+entries.length+' 筆紀錄</p></div><div class="section-actions"><label class="search">'+icon('search',18)+'<input id="search" type="search" placeholder="搜尋店家或來源" aria-label="搜尋交易" value="'+esc(search)+'"></label>'+
    actionButton('advanced-search',advancedSearch?'編輯跨月條件':'跨月篩選')+
    (advancedSearch?actionButton('clear-advanced','回到單月'):'<a class="button" href="/api/export.csv?month='+month+'&amp;currency='+currency+'" download>匯出本月 CSV</a>')+
    actionButton('import-csv','匯入 CSV')+(batchMode?'':actionButton('batch-toggle','選取多筆'))+'</div></div>'+range+'<div class="filters" aria-label="交易類型">'+[['all','全部'],...Object.entries(kinds),['repayment','代墊還款']].map(([id,label])=>'<button data-action="filter" data-id="'+id+'" aria-pressed="'+(filter===id)+'">'+label+'</button>').join('')+'</div>'+
    searchTotals(entries)+batchControls()+'<div class="transaction-list" id="transaction-results">'+(entries.length?batchRows(entries):blank('search','沒有符合的交易','試著調整日期、幣別或搜尋條件。'))+'</div>'+batchHistory()+'</section>'
}

function advancedSearchForm() {
  const values=advancedSearch || {}
  const option=(name,label,choices)=>'<label><span>'+label+'</span><select name="'+name+'">'+renderOptions([['','不限'],...choices],values[name]||'')+'</select></label>'
  const dateAttrs='type="date" max="'+model.today+'"'
  dialogContent('跨月交易篩選','<form class="editor" data-form="advanced-search"><div class="editor-grid">'+
    formInput('from','開始日期',values.from||'',dateAttrs)+formInput('to','結束日期',values.to||'',dateAttrs)+
    option('category','分類',model.categories.map(item=>[item,item]))+
    option('source','來源',[...model.sources.map(item=>[item.id,item.name]),['manual','手動補登'],['csv','CSV 匯入']])+
    option('currency','幣別',model.currencies.map(item=>[item,item]))+
    option('project','專案',model.projects.map(item=>[item.id,item.name]))+
    formInput('tag','標籤',values.tag||'','maxlength="24"')+
    formInput('min','最低金額',values.min||'','inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" maxlength="16"')+
    formInput('max','最高金額',values.max||'','inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" maxlength="16"')+
    '</div><p>金額以各筆交易的原幣比對，搜尋結果依幣別加總。</p><div class="dialog-actions">'+submitLabel('套用篩選')+'</div></form>')
}
function billsPage() {
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>帳單紀錄</h2><p>應繳金額與繳款截止日</p></div>'+link('installments','分期付款預測')+'</div>'+
    (model.bills.length?'<div class="bill-table">'+model.bills.map(bill=>'<button class="bill-row" data-action="bill" data-id="'+esc(bill.mail)+'"><span class="bill-card-icon">'+icon('credit',22)+'</span><span><strong>'+esc(cardName(bill))+' •••• '+esc(bill.card)+'</strong><small>'+prettyMonth(bill.period)+'期 · '+(bill.coverage==='details'?'包含交易明細':'僅涵蓋帳單總額')+' · <em class="bill-status payment-'+bill.paymentStatus.state+'">'+paymentLabel(bill)+'</em></small></span><span class="bill-row-date">'+bill.due+'</span><strong>'+fullMoney(bill.amount,bill.currency)+'</strong>'+icon('right',17)+'</button>').join('')+'</div>':blank('bill','尚無帳單','收到符合來源設定的電子帳單後會在這裡顯示。'))+'</section>'
}
const coverageLabels={ expense:'消費／付款',refund:'退款',income:'入帳',transfer:'轉帳／繳費',bill:'電子帳單' }
const runKinds={ manual:'立即同步',scheduled:'背景同步',startup:'啟動同步',replay:'指定區間重跑',trial:'試跑後匯入',retry:'本機重處理' }
const runStates={ running:'進行中',waiting:'等待',completed:'已完成',issues:'完成，有問題',error:'失敗',interrupted:'已中斷' }
let sampleState,syncPoll=false

function settingsPayload(form) {
  const fields=new FormData(form)
  return {
    id:form.dataset.id,senders:fields.get('senders'),subjects:fields.get('subjects'),coverage:fields.get('coverage'),
    coverageTypes:fields.getAll('coverageTypes'),enabled:fields.has('enabled'),
    ...(fields.has('notificationFormat')?{ notificationFormat:fields.get('notificationFormat') }:{})
  }
}

function sourceRuleForm(id,draft=null) {
  const source=model.sources.find(item=>item.id===id)
  if (!source) return
  const rule=draft || source
  const value=key=>Array.isArray(rule[key])?rule[key].join('\n'):rule[key]
  const coverage=Object.entries(coverageLabels).map(([kind,label])=>'<label class="editor-check">'+
    '<input type="checkbox" name="coverageTypes" value="'+kind+'" '+(rule.coverageTypes.includes(kind)?'checked':'')+'><span>'+label+'</span></label>').join('')
  const format=draft?draft.notificationFormat:source.formatOverride && JSON.stringify(source.formatOverride,null,2)
  const formatPanel=source.parser==='custom'?'':'<details'+(format?' open':'')+'><summary>通知欄位版型</summary>'+
    '<label><span>自訂版型 JSON</span><textarea name="notificationFormat" rows="8" maxlength="8192" spellcheck="false" placeholder="'+
    esc('{"fields":{"店家":["特約商店"]},"dateFormat":"roc"}')+'">'+esc(format || '')+'</textarea></label>'+
    '<p>留空使用部署預設。可先試解析去識別化的樣本。</p>'+
    (source.deployedFormat?'<details><summary>查看部署預設</summary><pre class="format-example">'+
      esc(JSON.stringify(source.deployedFormat,null,2))+'</pre></details>':'')+'</details>'
  dialogContent(source.name+' · 來源設定',
    '<form class="editor" data-form="source-settings" data-id="'+esc(id)+'"><label><span>允許的寄件者</span><textarea name="senders" rows="3" required>'+
    esc(value('senders'))+'</textarea></label><label><span>主旨包含片語</span><textarea name="subjects" rows="4" required>'+
    esc(value('subjects'))+'</textarea></label><p>寄件者須完全相符，主旨須包含至少一個片語。每行填一項。</p>'+
    (source.labelRestricted?'<p class="coverage-note">此來源另外受部署指定的 Gmail 標籤限制，可用整批試跑驗證。</p>':'')+
    formatPanel+
    '<fieldset class="source-coverage"><legend>涵蓋範圍</legend>'+coverage+'</fieldset>'+
    formInput('coverage','涵蓋範圍備註（選填）',rule.coverage||'','maxlength="200"')+
    '<label class="editor-check"><input type="checkbox" name="enabled" '+(rule.enabled?'checked':'')+'><span>啟用 Gmail 同步</span></label>'+
    '<div class="dialog-actions">'+(source.customized?actionButton('reset-source-rules','還原預設',id):'')+
    actionButton('test-source-draft','先試解析',id)+submitLabel('儲存來源設定')+'</div></form>')
}

function sourcePreviewForm(id,inputs={},draft=null) {
  const source=model.sources.find(item=>item.id===id)
  if (!source) return
  sampleState={ id,draft }
  dialogContent(source.name+' · 郵件試解析','<p>只使用貼上的純文字測試，結果不會寫入帳簿。寄件者與主旨可以留空。</p>'+
    (draft?'<p class="coverage-note">使用尚未儲存的來源規則。</p>':'')+
    '<form class="editor" data-form="source-preview" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('sender','測試寄件者（選填）',inputs.sender||'','maxlength="350"')+
    formInput('subject','測試主旨（選填）',inputs.subject||'','maxlength="250"')+
    '</div><label><span>通知純文字（請先去識別化）</span><textarea name="body" rows="9" required>'+esc(inputs.body||'')+'</textarea></label>'+
    '<div class="dialog-actions">'+(draft?actionButton('back-source-draft','返回設定',id):'')+
    (model.demo?actionButton('sample-mail','填入示範通知',id):'')+submitLabel('試解析')+'</div></form>'+
    '<div id="mail-preview-result" aria-live="polite"></div>')
}

function exampleMail(id) {
  const source=model.sources.find(item=>item.id===id)
  const kind=source.type==='wallet'?'付款':'消費'
  return { sender:source.type==='wallet'?'alerts@wallet.example':'alerts@bank.example',subject:kind+'通知',
    body:['類型：'+kind,'日期：'+model.today+' 09:30','店家：範例咖啡','幣別：TWD','金額：145','分類：餐飲美食'].join('\n') }
}

function formatParseResult(result) {
  const label=value=>value===null?'未提供':value?'符合':'不符'
  const checks=kv([['來源狀態',result.rule.enabled?'已啟用':'已暫停'],['寄件者規則',label(result.rule.sender)],['主旨規則',label(result.rule.subject)],
    ...(result.rule.conflicts.length?[['多來源規則衝突',result.rule.conflicts.map(sourceName).join('、')]]:[])])
  if (result.error) return '<h3>解析失敗</h3>'+checks+'<p class="issue-message">'+esc(result.error)+'</p>'
  const { bill,transactions }=result.parsed
  const rows=transactions.map(item=>'<div class="statement-row parse-preview-row"><span><strong>'+esc(item.title)+'</strong><small>'+
    item.day+' · '+esc(kinds[item.kind])+' · '+esc(item.category)+(item.card?' · •••• '+esc(item.card):'')+'</small></span>'+
    '<strong>'+fullMoney(item.amount,item.currency)+'</strong></div>').join('')
  return '<h3>解析成功</h3>'+checks+(bill?kv([['帳單期別',bill.period],['應繳金額',fullMoney(bill.amount,bill.currency)],
    ['截止日期',bill.due],['帳單涵蓋',bill.coverage==='details'?bill.count+' 筆明細':'僅帳單總額']]):'')+rows
}

async function runSourcePreview(form) {
  const submitted=Object.fromEntries(new FormData(form))
  const draft=sampleState?.id===form.dataset.id?sampleState.draft:null
  const control=form.querySelector('[type="submit"]')
  const output=dialog.querySelector('#mail-preview-result')
  control.disabled=true
  output.innerHTML='<p class="coverage-note">正在試解析…</p>'
  try {
    const result=await api('/api/source-preview',{ ...submitted,id:form.dataset.id,draft })
    if (!form.isConnected || !dialog.open) return
    if (result.login) { model=result; dialog.close(); render(); return }
    output.innerHTML=formatParseResult(result)
  } catch (error) {
    if (output.isConnected && dialog.open) output.innerHTML='<p class="issue-message">'+esc(error.message)+'</p>'
  } finally { control.disabled=false }
}

function syncHistoryPanel() {
  const rows=model.syncRuns.map(run=>{
    const count=run.sources.reduce((sum,item)=>sum+item.read,0)
    const status=runStates[run.status] || '未知狀態'
    return '<button class="fixed-row" type="button" data-action="sync-details" data-id="'+esc(run.id)+'">'+
      '<span class="transaction-icon '+(run.status==='issues'?'peach':'lilac')+'">'+icon('clock',18)+'</span><span><strong>'+esc(runKinds[run.kind] || '同步')+
      '</strong><small>'+syncDate(run.started)+' · 讀取 '+count+' 封</small></span><em class="bill-status">'+status+'</em>'+icon('right',16)+'</button>'
  }).join('')
  return '<section class="panel main-panel" id="sync-history-panel"><div class="panel-head"><div><h2>同步紀錄</h2><p>'+
    (model.demo?'示範郵件 · 最近 40 次':'最近 40 次同步與重處理')+'</p></div>'+
    (canReplay() && model.sources.some(item=>item.enabled)?actionButton('sync-replay','指定區間重跑','',true):'')+'</div>'+
    (rows||blank('clock','尚無同步紀錄','立即同步或重跑指定日期後即可查看。'))+'</section>'
}

function sourceToolsPage() {
  const rows=model.sources.map(item=>'<article class="source-rule-card">'+sourceRow(item,true)+
    '<div class="source-rules-list"><div><strong>寄件者</strong><p>'+item.senders.map(esc).join('、')+'</p></div><div><strong>主旨</strong><p>'+
    item.subjects.map(esc).join('、')+'</p></div></div>'+
    (item.labelRestricted?'<p class="coverage-note">僅掃描指定 Gmail 標籤</p>':'')+'<div class="section-actions source-coverage-tags">'+
    item.coverageTypes.map(kind=>'<span class="bill-status">'+coverageLabels[kind]+'</span>').join('')+'</div>'+
    '<div class="dialog-actions"><small class="parser-label">'+
    ({ mapping:'自訂通知欄位',custom:'部署來源解析器',basic:'內建純文字解析器' })[item.parser]+'</small>'+
    actionButton('test-source','試解析',item.id)+actionButton('edit-source-rules','編輯規則',item.id,true)+'</div></article>').join('')
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>來源規則</h2><p>'+
    (model.demo?'設定用於示範郵件。':'設定會在下次同步套用。')+'</p></div>'+link('sources','來源與同步')+'</div>'+
    sourceActions()+rows+'</section>'+syncHistoryPanel()+'</div>'
}

const canReplay=()=>model.connected && !model.gmailNeedsPreview && !model.gmailReauthorize

function sourceActions() {
  return '<div class="section-actions">'+(model.connected && !model.gmailReauthorize?actionButton('gmail-trial','整批試跑'):'')+
    actionButton('source-coverage','每月涵蓋檢查')+
    (!model.demo && canReplay()?actionButton('auto-sync',model.autoSync?'暫停背景同步':'啟用背景同步'):'')+'</div>'
}

function trialForm() {
  const sources=model.sources.filter(source=>source.enabled)
  if (!sources.length) { notify('請先啟用至少一個來源'); return }
  const from=new Date(Date.parse(model.today)-29*86400000).toISOString().slice(0,10)
  dialogContent(model.demo?'示範郵件試跑':'Gmail 試跑','<p>依台北時間的郵件收到日搜尋，最多 93 天。確認後才會匯入試跑中可解析的新增與更新通知。</p>'+
    '<form class="editor" data-form="gmail-trial">'+selection('source','試跑來源',[['all','所有啟用來源'],...sources.map(source=>[source.id,source.name])],'all')+
    '<div class="editor-grid">'+formInput('from','開始日期',from,'type="date" max="'+model.today+'" required')+
    formInput('to','結束日期',model.today,'type="date" max="'+model.today+'" required')+
    '</div><div class="dialog-actions">'+submitLabel('開始掃描')+'</div></form>')
}

function showTrial(trial) {
  const { id,status,sources,rows }=trial
  const counts=sources.map(item=>'<section class="sync-run-source"><h3>'+esc(sourceName(item.source))+'</h3>'+
    kv([['郵件日期',item.from+' 至 '+item.to],['狀態',runStates[item.state]],['讀取',item.read],
      ['新增',item.added],['更新',item.updated],['相同',item.unchanged],['解析失敗',item.failed],['帳單附件異常',item.detailIssues || 0],
      ['略過',item.skipped],['其中規則衝突',item.ambiguous]])+
    (item.error?'<p class="issue-message">'+esc(item.error)+'</p>':'')+'</section>').join('')
  const outcomes={ added:'新增',updated:'更新',unchanged:'相同',failed:'解析失敗' }
  const details=rows.length?'<details><summary>查看 '+rows.length+' 封候選通知</summary>'+rows.map(row=>
    '<section class="sync-run-source"><h3>'+esc(row.subject || '無主旨')+'</h3><p>'+esc(sourceName(row.source))+' · '+syncDate(row.received)+' · '+outcomes[row.outcome]+'</p>'+
    (row.error || row.bill?.detailIssue?'<p class="issue-message">'+esc(row.error || row.bill.detailIssue)+'</p>':'')+
    kv([...(row.transactions || []).map(tx=>[esc(tx.day+' · '+tx.title),fullMoney(tx.amount,tx.currency)]),
      ...(row.bill?[[esc(row.bill.period+' 期 · 截止 '+row.bill.due),fullMoney(row.bill.amount,row.bill.currency)]]:[])])+'</section>').join('')+'</details>':''
  const controls=status==='ready'?'<form class="editor" data-form="confirm-trial" data-id="'+esc(id)+'"><p>匯入後，首頁會依對帳規則更新。解析失敗的原通知會保存在來源頁，供你修正格式後重新處理。</p>'+
    (model.gmailNeedsPreview?'<label class="editor-check"><input type="checkbox" name="autoSync"><span>從本次試跑開始時間起，每 10 分鐘同步新通知</span></label>':'')+
    '<div class="dialog-actions">'+actionButton('new-trial','另選日期')+submitLabel('確認匯入')+'</div></form>':
    status==='running'?'<p id="trial-running" role="status">掃描中。關閉視窗後可回來查看進度。</p>':
    '<div class="dialog-actions">'+actionButton('new-trial','重新試跑','',true)+'</div>'
  dialogContent(status==='running'?'掃描郵件':status==='error'?'試跑未完成':'試跑結果',counts+
    (status==='running'?'':details)+controls)
}

let trialRequest=0
async function refreshTrial(payload) {
  const request=++trialRequest
  const screen=dialog.querySelector('.dialog-head')
  const read=await api('/api/gmail-trial',payload)
  if (request!==trialRequest || !screen?.isConnected || !dialog.open || read.login) return
  const trial=read.trial
  if (!trial || trial.status==='confirmed') { trialForm(); return }
  showTrial(trial)
  if (trial.status==='running') setTimeout(()=>{
    if (request===trialRequest && dialog.querySelector('#trial-running')) refreshTrial().catch(error=>notify(error.message))
  },1000)
}

async function openTrial() {
  dialogContent('整批試跑','<p role="status">讀取試跑進度…</p>')
  try { await refreshTrial() } catch (error) { notify(error.message); if (dialog.open) trialForm() }
}

async function showCoverage(period=current()) {
  const panel='<form class="editor" data-form="coverage-month"><div class="editor-grid">'+
    formInput('month','檢查月份',period,'type="month" max="'+current()+'" required')+
    '</div><div class="dialog-actions">'+submitLabel('查看月份')+'</div></form>'
  dialogContent('每月涵蓋檢查',panel+'<p id="coverage-loading" role="status">載入中…</p>')
  const loading=dialog.querySelector('#coverage-loading')
  try {
    const result=await api('/api/source-coverage?month='+encodeURIComponent(period))
    if (!loading.isConnected || !dialog.open || result.login) return
    const sections=result.sources.map(source=>{
      const configured=source.coverageTypes.map(kind=>coverageLabels[kind]).join('、') || '尚未設定'
      return '<section class="sync-run-source"><h3>'+esc(sourceName(source.source))+'</h3><p>'+esc(configured)+
        (source.enabled?'':' · 已暫停')+'</p>'+(source.coverage?'<p>'+esc(source.coverage)+'</p>':'')+
        (source.error?'<p class="issue-message">'+esc(source.error)+'</p>':'')+
        kv([['最後成功同步',syncDate(source.lastSync)],['已完整掃描',source.scan.days.scanned+' 天'],
          ['部分掃描',source.scan.days.partial+' 天'],['無掃描紀錄',source.scan.days.unscanned+' 天'],
          ['當月郵件',source.received || '無紀錄'],['解析異常',source.failed],
          ...Object.entries(source.kinds).map(([kind,count])=>[coverageLabels[kind] || '待分類入帳',count]),
          ['當期帳單',source.bills.total || '無紀錄'],['僅帳單總額',source.bills.summaryOnly],['附帳單明細',source.bills.withDetails],
          ['明細已配對',source.bills.matched],['明細已補登',source.bills.backfilled],['明細待核對',source.bills.review],['明細已略過',source.bills.ignored]])+
        (source.scan.rulesChanged?'<p class="coverage-note">來源規則已更新，請依目前規則補抓。</p>':'')+
        source.scan.gaps.map(({ from,to })=>'<div class="section-actions"><span>'+esc(from===to?from:from+' 至 '+to)+'</span>'+
          (source.enabled && canReplay()?actionButton('fill-scan-gap','補抓這段日期',[source.source,from,to,period].join('/')):'')+'</div>').join('')+
        '</section>'
    }).join('')
    dialogContent('每月涵蓋檢查',panel+'<p>掃描範圍按台北時間計算，截至昨天。「已完整掃描」的日期可能沒有通知。郵件按收到月份統計，帳單按期別統計。</p>'+sections)
  } catch (error) { if (loading.isConnected) loading.textContent=error.message }
}

async function fillScanGap(value) {
  const [source,from,to,period]=value.split('/')
  dialogContent('補抓通知','<p id="gap-progress" role="status">正在掃描 '+esc(from)+' 至 '+esc(to)+'…</p>')
  const progress=dialog.querySelector('#gap-progress')
  try {
    const next=await api('/api/sync-replay',{ source,from,to })
    if (next.login) return
    const id=next.syncRuns[0]?.id
    const poll=async()=>{
      if (!progress.isConnected || !dialog.open) return
      try {
        const result=await api('/api/sync-history')
        if (!progress.isConnected || !dialog.open || result.login) return
        const run=result.runs.find(item=>item.id===id)
        if (run?.status==='running') { setTimeout(poll,1000); return }
        if (!run || ['interrupted','issues'].includes(run.status)) {
          const stats=run?.sources[0]
          notify(stats?.error || (stats?.state==='issues'?'已掃描，部分通知需核對':'補抓未完成'))
        } else notify('已補抓指定日期')
        showCoverage(period)
        api().then(latest=>{
          if (!busy && !latest.login) { model=latest; render() }
        }).catch(()=>{})
      } catch (error) { if (progress.isConnected) progress.textContent=error.message }
    }
    await poll()
  } catch (error) {
    if (progress.isConnected) {
      progress.textContent=error.message
      progress.insertAdjacentHTML('afterend','<div class="dialog-actions">'+actionButton('source-coverage','返回涵蓋檢查',period)+'</div>')
    }
  }
}

function showSyncDetails(id) {
  const run=model.syncRuns.find(item=>item.id===id)
  if (!run) return
  const rows=run.sources.map(item=>'<section class="sync-run-source"><h3>'+esc(sourceName(item.source))+'</h3>'+
    kv([['郵件日期',item.from+' 至 '+item.to],['狀態',runStates[item.state]],['讀取',String(item.read)],
      ['新增',String(item.added)],['更新',String(item.updated)],['相同紀錄',String(item.unchanged)],['略過',String(item.skipped)],['其中為多來源規則衝突',String(item.ambiguous || 0)],['解析失敗',String(item.failed)],['帳單附件異常',String(item.detailIssues || 0)]])+
    (item.error?'<p class="issue-message">'+esc(item.error)+'</p>':'')+'</section>').join('')
  dialogContent(runKinds[run.kind]+' · '+runStates[run.status],'<p>'+syncDate(run.started)+(run.finished?' 至 '+syncDate(run.finished):'')+
    '</p>'+rows+(run.kind==='retry'?'<p>這次讀取的是已保存的通知原文。郵件識別碼保持相同。</p>':
      '<p>「讀取」包括經過寄件者、主旨與日期檢查的候選郵件。相同紀錄保持原郵件識別碼。</p>'))
}

function replayForm() {
  const from=new Date(Date.parse(model.today)-6*86400000).toISOString().slice(0,10)
  const sources=model.sources.filter(item=>item.enabled)
  if (!sources.length) return
  dialogContent('指定區間重跑','<p>依郵件收到日期、台北時間搜尋。已存在的郵件會用同一個識別碼更新。</p>'+
    '<form class="editor" data-form="sync-replay"><label><span>重跑來源</span><select name="source">'+
    renderOptions([['','所有啟用來源'],...sources.map(item=>[item.id,item.name])],'')+'</select></label><div class="editor-grid">'+
    formInput('from','開始日期',from,'type="date" max="'+model.today+'" required')+
    formInput('to','結束日期',model.today,'type="date" max="'+model.today+'" required')+
    '</div><div class="dialog-actions">'+submitLabel('開始重跑')+'</div></form>')
}

async function refreshSyncHistory() {
  if (!model || model.login || busy || syncPoll || page()!=='source-tools') return
  syncPoll=true
  try {
    const previous=model.syncRuns.some(item=>item.status==='running')
    const result=await api('/api/sync-history')
    if (busy || page()!=='source-tools' || result.login) return
    if (previous && !result.runs.some(item=>item.status==='running')) {
      const next=await api()
      if (page()==='source-tools' && !busy) { model=next; render() }
    } else {
      model.syncRuns=result.runs
      model.sources=result.sources
      const target=document.querySelector('#sync-history-panel')
      if (target && !target.contains(document.activeElement)) target.outerHTML=syncHistoryPanel()
    }
  } catch {}
  finally { syncPoll=false }
}

function syncStatusText() {
  if (model.demo) return '示範資料'
  if (!model.connected) return 'Gmail 尚未連線'
  if (model.gmailReauthorize) return 'Gmail 授權已失效'
  if (model.gmailNeedsPreview) return '等待首次試跑'
  return model.autoSync?'背景同步已啟用':'背景同步已暫停'
}

let localRetryPreview
const retryPageSize=100
function localRetryForm(value) {
  const [id,rawPage]=value.split(':')
  const source=model.sources.find(item=>item.id===id)
  if (!source?.failures.length) { notify('這個來源目前沒有待處理通知'); return }
  const index=Math.min(Number(rawPage) || 0,Math.ceil(source.failures.length/retryPageSize)-1)
  const start=index*retryPageSize
  const failures=[...source.failures].sort((a,b)=>b.received.localeCompare(a.received))
  const rows=failures.slice(start,start+retryPageSize).map(entry=>'<label class="import-preview-row">'+
    '<input type="checkbox" name="id" value="'+esc(entry.id)+'" checked><span><strong>'+esc(entry.subject || '無主旨')+'</strong>'+
    '<small>'+esc(syncDate(entry.received)+' · '+entry.error)+(entry.retryAt?' · 上次處理 '+esc(syncDate(entry.retryAt)):'')+
    '</small></span></label>').join('')
  dialogContent('批次重處理通知','<p>'+esc(source.name)+' · 第 '+(start+1)+' 至 '+Math.min(start+retryPageSize,failures.length)+' 封，共 '+failures.length+' 封</p>'+
    '<form class="editor" data-form="retry-preview" data-id="'+esc(id+':'+index)+'"><div class="import-preview-list">'+rows+
    '</div><div class="dialog-actions">'+(index?actionButton('retry-source','上一頁',id+':'+(index-1)):'')+
    (start+retryPageSize<failures.length?actionButton('retry-source','下一頁',id+':'+(index+1)):'')+submitLabel('預覽重處理')+'</div></form>')
}

async function previewLocalRetry(form,ids) {
  if (!ids.length) { notify('請選擇至少一封通知'); return }
  const submit=form.querySelector('[type=submit]')
  submit.disabled=true
  try {
    const { rows,revision,login }=await api('/api/retry/preview',{ ids })
    if (!form.isConnected || !dialog.open || login) return
    localRetryPreview={ ids,revision }
    const fixed=rows.filter(row=>!row.error).length
    const items=rows.map(row=>'<section class="sync-run-source"><h3>'+esc(row.subject || '無主旨')+'</h3>'+
      '<p>'+esc(row.error ? row.error+(row.retained?' · 保留既有結果':''):'可重新解析 · '+row.transactions+' 筆交易明細')+'</p>'+
      (row.bill?kv([['帳單期別',row.bill.period],['應繳金額',fullMoney(row.bill.amount,row.bill.currency)],['截止日',row.bill.due]]):'')+'</section>').join('')
    dialogContent('重處理預覽','<p>'+fixed+' 封可重新解析，'+(rows.length-fixed)+' 封仍需處理。確認後會沿用原郵件識別碼更新。</p>'+items+
      '<div class="dialog-actions">'+actionButton('retry-source','返回選擇',form.dataset.id)+actionButton('commit-retry','確認重處理','',true)+'</div>')
  } catch (error) { if (form.isConnected) notify(error.message) }
  finally { submit.disabled=false }
}

function sourcesPage() {
  const status=syncStatusText()
  const auth=new URLSearchParams(location.search).get('auth')
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>同步來源</h2><p>'+status+'</p></div>'+link('source-tools','來源設定與試解析')+'</div>'+sourceActions()+
    (!model.demo && auth?'<p class="issue-message">'+(auth==='owner'?'請使用設定的擁有者帳號。':'Gmail 授權未完成，請重新授權。')+'</p>':'')+
    model.sources.map(source=>'<article class="source-detail">'+sourceRow(source,true)+
      (source.error?'<p class="issue-message">'+icon('warning',16)+esc(source.error)+'</p>':'')+
      (source.failures.length?'<div class="section-actions">'+actionButton('retry-source','批次重處理',source.id+':0')+'</div>':'')+
      source.failures.map(entry=>'<div class="issue-message">'+icon('warning',16)+'<span>'+esc(entry.subject)+' · '+esc(entry.error)+(entry.retained?' · 保留上次解析結果':'')+'</span><button class="button" data-action="retry" data-id="'+esc(entry.id)+'">重新處理</button></div>').join('')+
      (source.type==='wallet'?'<p class="coverage-note">錢包餘額付款須有電子支付的個別通知才會列入。</p>':'')+'</article>').join('')+
    (!model.demo?'<div class="section-actions"><a class="button" href="/auth/google">'+(model.connected?'重新授權 Gmail':'連線 Gmail')+'</a>'+
    (model.connected?actionButton('disconnect-gmail','解除 Gmail 連線'):'')+
    '<button class="button logout" data-action="logout">登出工作區</button></div>':'')+'</section><section class="panel main-panel"><div class="panel-head"><div><h2>待核對</h2><p>'+model.review.length+' 筆需要確認</p></div><span class="minor-icon">'+icon('warning',19)+'</span></div>'+
    (model.review.length?model.review.map((item,index)=>'<button class="review-row" data-action="review" data-id="'+index+'"><span class="transaction-icon peach">'+icon('warning',18)+'</span><span><strong>'+esc(item.entry.title)+'</strong><small>'+esc(sourceName(item.entry.source))+' · '+({ classification:'入帳用途待分類', duplicate:'可能重複的通知', statement:'帳單明細待比對' })[item.type]+'</small></span><strong>'+fullMoney(item.entry.amount,item.entry.currency)+'</strong>'+icon('right',16)+'</button>').join(''):blank('check','所有交易均已核對','需要確認的交易會在這裡顯示。'))+'</section>'+
    '<section class="panel main-panel data-panel"><div class="panel-head"><div><h2>匯出與備份</h2><p>匯出交易，或合併還原相同來源設定的帳務備份。</p></div><span class="minor-icon">'+icon('shield',19)+'</span></div>'+
    '<div class="section-actions"><a class="button" href="/api/export.csv" download>匯出全部交易 CSV</a><a class="button" href="/api/backup" download>下載 JSON 備份</a>'+
    actionButton('backup-versions','備份版本')+actionButton('restore','還原備份')+'</div></section>'+importHistory()+csvTemplatesPanel()+'</div>'
}
function render(focus = '') {
  if (model?.login) {
    const auth = new URLSearchParams(location.search).get('auth')
    app.innerHTML = '<main class="signin">'+brand()+'<h1>登入帳單雷達</h1><p>使用工作區擁有者的 Google 帳號登入。登入後可在來源頁設定 Gmail 同步。</p>'+
      (auth?'<p class="issue-message">'+(auth==='owner'?'請使用設定的擁有者帳號。':'登入或授權未完成，請重試。')+'</p>':'')+
      '<div class="section-actions"><a class="button primary" href="/auth/login">使用 Google 登入</a>'+
      '<a class="button" href="/auth/google">'+icon('inbox',19)+'登入並連線 Gmail</a></div></main>'
    return
  }
  if (!model) return
  const main = { overview, transactions:transactionPage, bills:billsPage, recurring:recurringPage, reports:reportsPage, sources:sourcesPage, alerts:alertsPage, installments:installmentsPage, accounts:accountsPage, closing:closingPage, cashflow:cashflowPage, 'balance-checks':balanceChecksPage, annual:annualPage, advances:advancesPage, projects:projectsPage,wealth:wealthPage,'exchange-report':exchangePage,schedules:schedulesPage,'source-tools':sourceToolsPage }[page()]()
  app.innerHTML = navigation()+'<main id="main" class="workspace">'+header()+main+'</main>'
  if (focus) document.getElementById(focus)?.focus()
}
function dialogContent(title,content) {
  if (!dialog.open) focusReturn = document.activeElement
  dialog.setAttribute('aria-labelledby','dialog-title')
  dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">'+esc(title)+'</h2><button class="icon-button" aria-label="關閉" data-action="close">'+icon('close',21)+'</button></div>'+content
  if (!dialog.open) dialog.showModal()
}
dialog.addEventListener('close',()=>{
  restoreSelection=undefined
  localRetryPreview=undefined
  statementUploadPreview=undefined
  statementPdfDraft=undefined
  if (focusReturn?.isConnected) focusReturn.focus()
})
dialog.addEventListener('click',event=>{ if (event.target===dialog) dialog.close() })
const kv = rows => '<dl class="detail-list">'+rows.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'
const actionButton = (action,label,id='',primary=false) => '<button type="button" class="button '+(primary?'primary':'')+'" data-action="'+action+'" data-id="'+esc(id)+'">'+label+'</button>'
const renderOptions = (pairs,selected) => pairs.map(([value,label])=>'<option value="'+esc(value)+'" '+(value===selected?'selected':'')+'>'+esc(label)+'</option>').join('')
const selection = (name,label,rows,value) => '<label><span>'+label+'</span><select name="'+name+'" required>'+renderOptions(rows,value)+'</select></label>'
const formInput = (name,label,value,attributes) => '<label><span>'+label+'</span><input name="'+name+'" value="'+esc(value)+'" '+attributes+'></label>'
const submitLabel = label => '<button class="button primary" type="submit">'+label+'</button>'
const fieldMoney = (amount,code) => amount===undefined?'':(amount/scale(code)).toFixed(scale(code)===1?0:2)

let trendAnchor
function monthOffset(period,offset) {
  const date=new Date(period+'-01T00:00:00Z')
  date.setUTCMonth(date.getUTCMonth()+offset)
  return date.toISOString().slice(0,7)
}
const deltaMoney = value => (value>0?'+':'')+fullMoney(value)

function trendPanel() {
  const end=trendAnchor && month<=trendAnchor && month>=monthOffset(trendAnchor,-5)?trendAnchor:month
  const periods=Array.from({length:6},(_,index)=>monthOffset(end,index-5))
  const series=[['income','收入'],['expense','支出'],['balance','結餘']]
  const allValues=periods.flatMap(period=>series.map(([id])=>reportFor(period)[id]))
  const top=Math.max(1,...allValues)
  const bottom=Math.min(0,...allValues)
  const range=top-bottom
  const zero=100*top/range
  const selected=reportFor()
  const previous=reportFor(monthOffset(month,-1))
  const months=periods.map(period=>{
    const row=reportFor(period)
    const label=row.count?series.map(([id,title])=>title+' '+fullMoney(row[id])).join('，'):'無收支紀錄'
    return '<button type="button" class="trend-month" data-action="trend-select" data-id="'+period+'" data-end="'+end+'" aria-pressed="'+(period===month)+'" aria-label="'+esc(prettyMonth(period)+'，'+label)+'" title="'+esc(label)+'">'+
      '<span class="trend-plot" aria-hidden="true">'+series.map(([id])=>{
        const value=row[id]
        return '<i class="trend-bar trend-'+id+(value<0?' negative':'')+'" style="--height:'+Math.abs(value)/range*100+'%"></i>'
      }).join('')+'</span><span class="trend-month-label">'+Number(period.slice(5))+'月</span></button>'
  }).join('')
  return '<section class="panel main-panel trend-panel"><div class="panel-head"><div><h2>月度收支趨勢</h2><p>'+prettyMonth(periods[0])+'至 '+prettyMonth(end)+'</p></div><span class="minor-icon">'+icon('chart',19)+'</span></div>'+
    '<div class="trend-legend">'+series.map(([id,title])=>'<span><i class="trend-'+id+'"></i>'+title+'</span>').join('')+'</div>'+
    (periods.some(period=>reportFor(period).count)?'<div class="trend-chart" aria-label="近六個月收支圖" style="--zero:'+zero+'%">'+months+'</div>':
      blank('chart','這六個月沒有收支紀錄','有交易收入、支出或退款時會顯示趨勢。'))+
    '<div class="trend-focus"><h3>'+prettyMonth(month)+'</h3>'+(!selected.count?'<span class="trend-note">無收支紀錄</span>':'')+'</div>'+
    '<dl class="trend-metrics">'+series.map(([id,title])=>'<div><dt>'+title+'</dt><dd>'+fullMoney(selected[id])+'</dd>'+
      (selected.count && previous.count?'<small>較前月 '+deltaMoney(selected[id]-previous[id])+'</small>':'')+'</div>').join('')+'</dl></section>'
}

function budgetsPanel() {
  const report=reportFor()
  const budgets=Object.values(report.budgets)
  const sum=budgets.reduce((total,item)=>({ limit:total.limit+item.limit, spent:total.spent+item.spent }),{ limit:0,spent:0 })
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>分類預算</h2><p>'+prettyMonth(month)+' · '+currency+'</p></div><span class="minor-icon">'+icon('wallet',19)+'</span></div>'+
    (budgets.length?'<div class="budget-summary"><span>已設定 '+budgets.length+' / '+categories.length+' 個分類</span><strong>'+fullMoney(sum.spent)+' / '+fullMoney(sum.limit)+'</strong></div>':'<p class="budget-empty">選擇分類設定本月上限。</p>')+
    '<div class="budget-list">'+categories.map(([category,color,glyph,tone])=>{
      const budget=report.budgets[category]
      const spent=report.amounts[category] || 0
      if (!budget) return '<button type="button" class="budget-row" data-action="edit-budget" data-id="'+category+'"><span class="transaction-icon '+tone+'">'+icon(glyph,18)+'</span>'+
        '<span class="budget-body"><strong>'+category+'</strong><small>淨支出 '+fullMoney(spent)+'</small></span><span class="budget-link">設定</span></button>'
      const rate=Math.max(0,Math.min(100,100*spent/budget.limit))
      const over=budget.remaining<0
      return '<button type="button" class="budget-row" data-action="edit-budget" data-id="'+category+'"><span class="transaction-icon '+tone+'">'+icon(glyph,18)+'</span>'+
        '<span class="budget-body"><strong>'+category+'</strong><small>'+fullMoney(spent)+' / '+fullMoney(budget.limit)+'</small>'+
        '<span aria-hidden="true" class="budget-rail"><i style="--progress:'+rate+'%;--budget-color:'+(over?'#bc4e52':color)+'"></i></span></span>'+
        '<span class="budget-badge '+(over?'over':'')+'">'+(over?'超支 ':'剩餘 ')+fullMoney(Math.abs(budget.remaining))+'</span></button>'
    }).join('')+'</div><p class="coverage-note">依交易日計算淨支出。退款沖減退款月份的支出。</p></section>'
}

function rulesPanel() {
  const counts=new Map()
  for (const entry of model.transactions) {
    if (entry.categoryRule && !Object.hasOwn(entry.correction || {},'category')) {
      const id=entry.categoryRule.id
      counts.set(id,(counts.get(id) || 0)+1)
    }
  }
  const rows=model.categoryRules.map(rule=>'<button type="button" class="rule-row" data-action="edit-rule" data-id="'+esc(rule.id)+'">'+
    '<span class="transaction-icon lilac">'+icon('search',17)+'</span><span><strong>'+esc(rule.keyword)+'</strong><small>'+
    (rule.mode==='exact'?'完全相符':'包含關鍵字')+' · '+(rule.source?esc(sourceName(rule.source)):'所有同步來源')+' · '+esc(rule.category)+'</small></span>'+
    '<em class="bill-status '+(rule.enabled?'payment-paid':'')+'">'+(rule.enabled?(counts.get(rule.id)||0)+' 筆套用':'已停用')+'</em>'+icon('right',16)+'</button>').join('')
  return '<section class="panel main-panel rules-panel"><div class="panel-head"><div><h2>自訂分類規則</h2><p>依同步交易的店家名稱與來源自動分類。</p></div>'+
    actionButton('new-rule','新增規則','',true)+'</div>'+(rows||blank('search','尚未設定分類規則','例如把店名包含 Uber 的交易歸到交通出行。'))+
    '<p class="coverage-note">依優先順序套用第一條相符規則，手動更正的分類優先。已連結原交易的退款會沿用原交易分類。</p></section>'
}

function reportsPage() {
  return '<div class="overview-tools">'+link('annual','年度報表')+'</div><div class="report-grid">'+budgetsPanel()+trendPanel()+rulesPanel()+'</div>'
}

function budgetForm(category) {
  if (!model.categories.includes(category)) return
  const budget=reportFor().budgets[category]
  dialogContent(category+'預算','<p>'+prettyMonth(month)+' · '+currency+'</p>'+
    '<form class="editor" data-form="budget" data-id="'+esc(category)+'">'+
    formInput('limit','預算金額',fieldMoney(budget?.limit,currency),'inputmode="decimal" required maxlength="24"')+
    '<div class="dialog-actions">'+(budget?actionButton('delete-budget','移除預算',category):'')+submitLabel('儲存預算')+'</div></form>')
}

function ruleForm(id='') {
  const rule=model.categoryRules.find(item=>item.id===id)
  if (id && !rule) return
  const defaultPriority=Math.min(999,Math.max(0,...model.categoryRules.map(item=>item.priority))+10)
  dialogContent(rule?'編輯分類規則':'新增分類規則',
    '<form class="editor" data-form="rule" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('keyword','店家關鍵字',rule?.keyword||'','maxlength="120" required')+
    selection('mode','比對方式',[['contains','包含關鍵字'],['exact','完全相符']],rule?.mode||'contains')+
    '<label><span>來源</span><select name="source">'+renderOptions([['','所有同步來源'],...model.sources.map(item=>[item.id,item.name])],rule?.source||'')+'</select></label>'+
    selection('category','套用分類',model.categories.map(item=>[item,item]),rule?.category||'其他支出')+
    formInput('priority','優先順序',rule?.priority||defaultPriority,'type="number" min="1" max="999" required')+
    '</div><p>數字越小越優先。優先順序相同時先使用較早建立的規則。儲存後也會重新分類符合條件的既有交易。</p>'+
    '<label class="editor-check"><input type="checkbox" name="enabled" '+(rule?.enabled===false?'':'checked')+'><span>啟用規則</span></label>'+
    '<div class="dialog-actions">'+(rule?actionButton('delete-rule','刪除規則',id):'')+submitLabel('儲存規則')+'</div></form>')
}

function recurringPage() {
  const subscriptions = model.subscriptions.map(item=>{
    const change = item.change ? (item.previousAmount===undefined?' · 較預估 ':' · 較上期 ')+(item.change>0?'+':'−')+fullMoney(Math.abs(item.change),item.currency) : ''
    const title = item.latest ? '最近扣款 '+prettyDay(item.latest.day)+change : '尚無相符扣款'
    return '<button class="fixed-row" data-action="edit-subscription" data-id="'+esc(item.id)+'"><span class="transaction-icon lilac">'+icon('clock',18)+'</span><span><strong>'+esc(item.title)+'</strong><small>'+esc(title)+'</small></span><span class="fixed-amount"><strong>'+fullMoney(item.latest?.amount ?? item.amount,item.currency)+'</strong><small>預計 '+prettyDay(item.next)+'</small></span>'+icon('right',16)+'</button>'
  }).join('')
  const candidates = model.suggestions.map(item=>'<div class="fixed-row"><span class="transaction-icon mint">'+icon('music',19)+'</span><span><strong>'+esc(item.title)+'</strong><small>約每月 '+item.day+' 日 · '+fullMoney(item.amount,item.currency)+'</small></span>'+actionButton('track-suggestion','開始追蹤',item.key)+'</div>').join('')
  const anomalies=model.subscriptions.flatMap(item=>item.anomalies.map(anomaly=>({ item,anomaly })))
  const issues=anomalies.map(({ item,anomaly })=>'<section class="sync-run-source"><h3>'+esc(item.title)+' · '+(anomaly.level==='missing'?'可能漏扣':'可能重複扣款')+'</h3>'+
    '<p>預計扣款日 '+esc(anomaly.due)+'</p>'+anomaly.transactions.map(row=>
      '<div class="section-actions">'+actionButton('transaction',esc(row.day+' · '+fullMoney(row.amount,item.currency)),row.id)+'</div>').join('')+'</section>').join('')
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>扣款異常</h2><p>檢查本月與上月，依預計扣款日前後三天核對。</p></div><span class="minor-icon">'+icon('warning',19)+'</span></div>'+
    (issues||blank('check','目前沒有扣款異常','開始追蹤固定支出後，會在扣款日經過寬限期時提醒核對。'))+'</section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>追蹤中</h2><p>'+model.subscriptions.length+' 項固定支出</p></div><span class="minor-icon">'+icon('calendar',19)+'</span></div>'+
    (subscriptions||blank('clock','尚未追蹤固定支出','可新增固定支出，或從扣款建議加入。'))+'</section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>扣款建議</h2><p>依連續月份的扣款日期與店家整理。</p></div><span class="minor-icon">'+icon('radar',19)+'</span></div>'+
    (candidates||blank('check','目前沒有新的建議','累積連續月份的交易後會更新。'))+'</section></div>'
}

const projectName = id => model.projects.find(item=>item.id===id)?.name || ''
const typeName = entry => entry.repayment?'代墊還款':kinds[entry.kind]
const moneyInputAttrs='inputmode="decimal" maxlength="24" required'
const detailPartFields = (operation,row={},code=currency,index=0) => '<div class="part-line" data-line>'+
  (operation==='split'?selection('category','分類',model.categories.map(item=>[item,item]),row.category||model.categories[Math.min(index,model.categories.length-1)]):
    '<input type="hidden" name="personId" value="'+esc(row.id||'')+'">'+formInput('personName','代墊對象',row.name||'','maxlength="60" required'))+
  formInput('partAmount',operation==='split'?'拆分金額':'應還金額',fieldMoney(row.amount,code),moneyInputAttrs)+
  actionButton('remove-part','移除')+'</div>'

function detailEditor(id,operation) {
  const entry=model.transactions.find(item=>item.id===id)
  if (!entry) return
  const advance=model.advances.find(item=>item.entry===id)
  const split=operation==='split'
  const rows=split?(entry.split?.parts || entry.splitDraft || [{ category:entry.category },{}]):(advance?.people || [{}])
  const canRemove=split?(entry.split && !entry.split.inherited) || entry.splitStale:Boolean(advance)
  dialogContent(split?'拆分交易':'設定代墊','<p>'+esc(entry.title)+' · '+fullMoney(entry.amount,entry.currency)+'</p>'+
    '<form class="editor" data-form="'+operation+'" data-id="'+esc(id)+'" data-currency="'+entry.currency+'"><div class="part-list">'+
    rows.map((row,index)=>detailPartFields(operation,row,entry.currency,index)).join('')+'</div>'+
    '<div class="dialog-actions">'+actionButton('add-part',split?'新增拆分明細':'新增代墊對象')+'</div>'+
    '<p>'+(split?'各分類金額須加總等於原交易金額。':'自己負擔的金額等於原交易扣除他人應還的金額。')+'</p>'+
    '<div class="dialog-actions">'+(canRemove?actionButton(split?'delete-split':'delete-advance',split?'移除拆分':'移除代墊',id):'')+
    submitLabel(split?'儲存拆分':'儲存代墊')+'</div></form>')
}

function advancesPage() {
  const list=model.advances.map(item=>'<button type="button" class="fixed-row" data-action="show-advance" data-id="'+esc(item.entry)+'">'+
    '<span class="transaction-icon '+(item.remaining?'peach':'mint')+'">'+icon('transactions',18)+'</span><span><strong>'+esc(item.title)+'</strong><small>'+
    item.day+' · '+item.people.length+' 位代墊對象'+(item.invalid || item.staleLinks.length?' · 有待確認資料':'')+'</small></span>'+
    '<span class="fixed-amount"><strong>'+fullMoney(item.remaining,item.currency)+'</strong><small>'+(item.remaining?'尚待收回':'已收齊')+'</small></span>'+icon('right',16)+'</button>').join('')
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>應收代墊</h2><p>收到還款時可配對入帳或補登。</p></div>'+
    link('transactions','前往交易')+'</div>'+(list||blank('transactions','尚無代墊紀錄','打開任一支出明細，即可設定代墊。'))+'</section>'
}

function showAdvance(id) {
  const advance=model.advances.find(item=>item.entry===id)
  if (!advance) return
  const people=advance.people.map(person=>'<section class="advance-person"><h3>'+esc(person.name)+'</h3><p>應還 '+fullMoney(person.amount,advance.currency)+
    ' · 已收 '+fullMoney(person.received,advance.currency)+' · 待收 '+fullMoney(person.remaining,advance.currency)+'</p>'+
    person.transactions.map(repayment=>'<div class="statement-row import-history-row"><span><strong>'+esc(repayment.title)+'</strong><small>'+
      repayment.day+' · '+fullMoney(repayment.amount,advance.currency)+'</small></span>'+
      actionButton('unlink-repayment','解除配對',repayment.linkId)+'</div>').join('')+
    (!advance.invalid && person.remaining?'<div class="dialog-actions">'+actionButton('link-repayment','配對入帳',person.id)+
      actionButton('manual-repayment','補登還款',person.id)+'</div>':'')+'</section>').join('')
  dialogContent(advance.title+' · 代墊',kv([
    ['原交易',fullMoney(advance.amount,advance.currency)],
    ['自己負擔',advance.ownAmount===null?'需重新確認':fullMoney(advance.ownAmount,advance.currency)],
    ['已收款',fullMoney(advance.received,advance.currency)],['待收款',fullMoney(advance.remaining,advance.currency)]
  ])+(advance.invalid?'<p class="issue-message">原交易類型、幣別或金額已變動，請重新確認代墊。</p>':'')+people+
    (advance.staleLinks.length?'<h3>待檢查的還款配對</h3>'+advance.staleLinks.map(item=>'<div class="statement-row import-history-row"><strong>'+
      esc(item.title)+'</strong>'+actionButton('unlink-repayment','解除配對',item.id)+'</div>').join(''):'')+
    '<div class="dialog-actions">'+actionButton('transaction','查看原交易',id)+actionButton('edit-advance','編輯代墊',id,true)+'</div>')
}

function repaymentForm(personId,manual) {
  const advance=model.advances.find(item=>item.people.some(person=>person.id===personId))
  const person=advance?.people.find(item=>item.id===personId)
  if (!person || !person.remaining) return
  const candidates=model.transactions.filter(entry=>['income','unclassified'].includes(entry.kind) && !entry.repayment &&
    entry.currency===advance.currency && entry.day>=advance.day && entry.day<=model.today && entry.amount<=person.remaining)
  dialogContent(manual?'補登還款':'配對入帳','<p>'+esc(person.name)+' · 待收 '+fullMoney(person.remaining,advance.currency)+'</p>'+
    (manual || candidates.length?'<form class="editor" data-form="repayment" data-original="'+esc(advance.entry)+'" data-person="'+esc(personId)+'" data-mode="'+(manual?'manual':'linked')+'">'+
      (manual?formInput('day','收款日期',model.today,'type="date" min="'+advance.day+'" max="'+model.today+'" required')+
      formInput('amount','實收金額',fieldMoney(person.remaining,advance.currency),moneyInputAttrs):
      selection('id','入帳紀錄',candidates.map(item=>[item.id,item.day+' · '+item.title+' · '+fullMoney(item.amount,item.currency)]),candidates[0]?.id))+
      '<div class="dialog-actions">'+submitLabel(manual?'儲存還款':'確認還款配對')+'</div></form>':
      '<p class="coverage-note">找不到符合幣別、日期和待收金額的入帳。</p><div class="dialog-actions">'+actionButton('manual-repayment','補登還款',personId)+'</div>'))
}

function accountRulesPanel() {
  const count=Object.keys(model.accounts.suggestions).length
  const rows=model.accountRules.map(rule=>'<button type="button" class="rule-row" data-action="edit-account-rule" data-id="'+esc(rule.id)+'">'+
    '<span class="transaction-icon lilac">'+icon('transactions',17)+'</span><span><strong>'+esc(rule.name)+'</strong><small>'+
    [rule.source?sourceName(rule.source):'',rule.card?'•••• '+rule.card:'',rule.template?model.csvTemplates.find(item=>item.id===rule.template)?.name:'',accountName(rule.account)]
      .filter(Boolean).map(esc).join(' · ')+'</small></span><em class="bill-status '+(rule.enabled?'payment-paid':'')+'">'+(rule.enabled?'已啟用':'已停用')+
    '</em>'+icon('right',16)+'</button>').join('')
  return '<section class="panel main-panel data-panel"><div class="panel-head"><div><h2>自動歸戶規則</h2><p>'+
    (count?count+' 筆有多個候選帳戶或方向，請在未歸戶交易中確認。':'使用來源、卡片或 CSV 範本對應帳戶。')+'</p></div>'+
    (model.accounts.accounts.length?actionButton('new-account-rule','新增歸戶規則','',true):'')+'</div>'+
    (rows||blank('transactions','尚未建立歸戶規則','建立帳戶和規則後，唯一符合的交易會自動歸戶。'))+'</section>'
}

function accountRuleForm(id='') {
  const rule=model.accountRules.find(item=>item.id===id)
  if (id && !rule) return
  const options=(key,label,choices,value)=>'<label><span>'+label+'</span><select name="'+key+'">'+renderOptions([['','不限制'],...choices],value||'')+'</select></label>'
  dialogContent(rule?'編輯歸戶規則':'新增歸戶規則','<form class="editor" data-form="account-rule" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('name','規則名稱',rule?.name||'','maxlength="120" required')+
    selection('account','目標帳戶',model.accounts.accounts.map(item=>[item.id,item.name+' · '+item.currency]),rule?.account||model.accounts.accounts[0]?.id)+
    options('source','來源（選填）',[...model.sources.map(item=>[item.id,item.name]),['csv','CSV 匯入']],rule?.source)+
    formInput('card','卡片末四碼（選填）',rule?.card||'','inputmode="numeric" pattern="[0-9]{4}" maxlength="4"')+
    options('template','CSV 範本（選填）',model.csvTemplates.map(item=>[item.id,item.name]),rule?.template)+
    '<label><span>符合規則的轉帳</span><select name="transfer">'+renderOptions([['','不自動歸戶'],['out','歸為轉出'],['in','歸為轉入']],rule?.transfer||'')+'</select></label>'+
    '</div><p>至少指定來源、卡片末四碼或 CSV 範本之一。所有已指定條件都須符合，手動歸戶優先。規則會重新計算既有及後續同步的交易。</p>'+
    '<label class="editor-check"><input type="checkbox" name="enabled" '+(rule?.enabled===false?'':'checked')+'><span>啟用規則</span></label>'+
    '<div class="dialog-actions">'+(rule?actionButton('delete-account-rule','移除規則',id):'')+submitLabel('儲存歸戶規則')+'</div></form>')
}

function projectsPage() {
  const rows=model.projects.map(project=>'<button type="button" class="fixed-row" data-action="show-project" data-id="'+esc(project.id)+'">'+
    '<span class="transaction-icon lilac">'+icon('shop',18)+'</span><span><strong>'+esc(project.name)+'</strong><small>'+project.count+' 筆交易</small></span>'+
    '<span class="fixed-amount">'+Object.entries(project.totals).map(([code,item])=>'<strong>'+fullMoney(item.expense,code)+'</strong>').join('')+
    '<small>淨支出</small></span>'+icon('right',16)+'</button>').join('')
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>跨月專案</h2><p>用專案彙整跨月交易，也可在交易頁依標籤篩選。</p></div>'+
    actionButton('new-project','新增專案','',true)+'</div>'+(rows||blank('shop','尚未建立專案','可建立旅遊、搬家等專案，並從交易明細加入。'))+'</section>'
}

function projectForm(id='') {
  const project=model.projects.find(item=>item.id===id)
  if (id && !project) return
  dialogContent(project?'編輯專案':'新增專案','<form class="editor" data-form="project" data-id="'+esc(id)+'">'+
    formInput('name','專案名稱',project?.name||'','maxlength="80" required')+
    '<label><span>專案備註</span><textarea name="notes" rows="3" maxlength="500">'+esc(project?.notes||'')+'</textarea></label>'+
    '<div class="dialog-actions">'+(project?actionButton('delete-project','移除專案',id):'')+submitLabel('儲存專案')+'</div></form>')
}

function showProject(id) {
  const project=model.projects.find(item=>item.id===id)
  if (!project) return
  const rows=model.transactions.filter(entry=>entry.project===id)
  dialogContent(project.name,(project.notes?'<p>'+esc(project.notes)+'</p>':'')+kv([
    ['交易數量',String(project.count)],...Object.entries(project.totals).map(([code,sum])=>[code+' 淨支出',fullMoney(sum.expense,code)])
  ])+rows.slice(0,12).map(transactionRow).join('')+
    '<div class="dialog-actions">'+actionButton('project-search','查看專案交易',id)+actionButton('edit-project','編輯專案',id,true)+'</div>')
}

function labelsForm(id) {
  const entry=model.transactions.find(item=>item.id===id)
  if (!entry) return
  dialogContent('交易標籤與專案','<form class="editor" data-form="transaction-labels" data-id="'+esc(id)+'">'+
    '<label><span>所屬專案</span><select name="project">'+renderOptions([['','不加入專案'],...model.projects.map(item=>[item.id,item.name])],entry.project||'')+'</select></label>'+
    formInput('tags','標籤，以逗號分隔',(entry.tags||[]).join('，'),'maxlength="220"')+
    '<div class="dialog-actions">'+submitLabel('儲存標籤與專案')+'</div></form>')
}

function showTransaction(id) {
  const entry = model.transactions.find(row=>row.id===id)
  if (!entry) return
  const original = model.transactions.find(row=>row.id===entry.originalId)
  const manual = isLocalTransaction(entry)
  const assignment=model.accounts.assignments[entry.id]
  const advance=model.advances.find(item=>item.entry===entry.id)
  const splitRows=entry.split?.parts || entry.repayment?.parts
  const previous = entry.correction && Object.entries(entry.correction).map(([key,value])=>{
    const labels={ amount:'原始金額',title:'原始說明',day:'原始交易日',category:'原始分類',kind:'原始類型',card:'原始卡片末四碼',currency:'原始幣別' }
    return [labels[key],key==='amount'?fullMoney(value,entry.correction.currency || entry.currency):key==='kind'?kinds[value]:value||'無']
  })
  dialogContent(entry.title,kv([
    ['金額',fullMoney(entry.amount,entry.currency)],['交易日期',entry.day],['類型',typeName(entry)],
    ...(assignment?[['歸屬帳戶',accountName(assignment.account)+(assignment.method==='rule'?' · 規則':'')+(entry.kind==='transfer'?(assignment.direction==='in'?' · 轉入':' · 轉出'):'')]]:[]),
    ...(['expense','refund'].includes(entry.kind)?[['分類',entry.category]]:[]),
    ...(entry.project?[['專案',projectName(entry.project)]]:[]),
    ...(entry.tags?.length?[['標籤',entry.tags.join('、')]]:[]),
    ...(entry.repayment?[['還款人',entry.repayment.person]]:[]),
    ...(entry.card?[['卡片末四碼',entry.card]]:[]),...(entry.reference?[['參考號',entry.reference]]:[]),
    ...(original?[['原交易',original.title+' · '+original.day]]:[]),
    ...(entry.categoryRule && !Object.hasOwn(entry.correction || {},'category')?[['分類來源','自訂規則 · '+(model.categoryRules.find(item=>item.id===entry.categoryRule.id)?.keyword || '')]]:[]),
    ...(previous || [])
  ])+(splitRows?'<h3>'+(entry.repayment?'沖減支出分類':'拆分明細')+'</h3>'+kv(splitRows.map(row=>[esc(row.category),fullMoney(row.amount,entry.currency)])):'')+
  (entry.splitStale?'<p class="issue-message">原交易已變動，請重新確認拆分。</p>':'')+
  (model.accounts.suggestions[entry.id]?'<p class="issue-message">有多個歸戶建議，請手動確認帳戶。</p>':'')+
  '<h3>來源證據</h3><ul class="evidence">'+entry.evidence.map(item=>'<li>'+icon(item.statement?'bill':item.source==='manual'?'transactions':'inbox',17)+'<div><strong>'+esc(sourceName(item.source))+(['manual','csv'].includes(item.source)?'':' · '+(item.statement?'電子帳單':'交易通知'))+'</strong><small>'+esc(item.id)+'</small></div></li>').join('')+'</ul>'+
  '<div class="dialog-actions">'+(entry.flagged || entry.kind==='unclassified'?'<a class="button" href="#sources" data-action="close">前往核對</a>':'')+
  actionButton('transaction-history','交易異動',entry.id)+
  (entry.kind!=='unclassified'?actionButton('assign-account','設定歸屬帳戶',entry.id):'')+
  actionButton('edit-labels','標籤與專案',entry.id)+
  ((['expense','refund'].includes(entry.kind) || entry.splitStale) && !entry.repayment?actionButton('edit-split','拆分交易',entry.id):'')+
  (advance?actionButton('show-advance','查看代墊',entry.id):entry.kind==='expense'?actionButton('edit-advance','設定代墊',entry.id):'')+
  (entry.repayment?actionButton('show-advance','查看原代墊',entry.repayment.original):'')+
  (entry.correction?actionButton('reset-transaction','還原來源欄位',entry.id):'')+
  actionButton('edit-transaction',manual?'編輯交易':'更正交易',entry.id,true)+'</div>')
}
const accountLabels={ bank:'銀行', cash:'現金', wallet:'電子錢包' }
const accountName = id => model.accounts.accounts.find(item=>item.id===id)?.name || '帳戶'
const asDate = value => esc(value || '')
let accountListLimit=8

function accountsPage() {
  const data=model.accounts
  const cards=data.accounts.map(account=>'<button type="button" class="account-card" data-action="edit-account" data-id="'+esc(account.id)+'">'+
    '<span class="transaction-icon lilac">'+icon(account.type==='cash'?'wallet':'credit',20)+'</span><span><strong>'+esc(account.name)+'</strong>'+
    '<small>'+accountLabels[account.type]+' · '+account.entries+' 筆已歸戶</small></span>'+
    '<span class="account-balance"><small>估算餘額</small><strong>'+fullMoney(account.balance,account.currency)+'</strong></span></button>').join('')
  const missing=data.unassigned.slice(0,accountListLimit).map(id=>model.transactions.find(entry=>entry.id===id)).filter(Boolean)
  const pending=data.pending.map(entry=>{
    const options=data.candidates.find(row=>row.out===entry.id)
    return '<div class="statement-row pairing-row"><span><strong>'+esc(entry.title)+'</strong><small>'+
      (entry.direction==='out'?'轉出':'轉入')+' · '+esc(accountName(entry.account))+' · '+entry.day+'</small></span>'+
      '<strong>'+fullMoney(entry.amount,entry.currency)+'</strong>'+
      (options?actionButton('pair-transfer','配對 '+options.into.length+' 筆候選',entry.id):'')+'</div>'
  }).join('')
  const paired=data.pairs.map(pair=>'<div class="statement-row pairing-row"><span><strong>'+esc(accountName(pair.out.account))+' → '+esc(accountName(pair.into.account))+'</strong><small>'+
    pair.out.day+' · '+pair.into.day+'</small></span><strong>'+fullMoney(pair.out.amount,pair.out.currency)+'</strong>'+
    actionButton('unpair-transfer','解除配對',pair.id)+'</div>').join('')
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>帳戶餘額</h2><p>依期初餘額與已歸戶交易估算，信用卡消費請以實際扣款歸戶。</p></div>'+
    '<div class="section-actions">'+link('balance-checks','餘額核對')+link('cashflow','現金流與目標')+'</div></div>'+(cards||blank('wallet','尚未新增帳戶','建立帳戶後，可從交易明細指定歸屬。'))+
    '</section><section class="panel main-panel"><div class="panel-head"><div><h2>轉帳配對</h2><p>同幣別、同金額，日期相隔最多 3 天。</p></div>'+
    '<span class="minor-icon">'+icon('transactions',19)+'</span></div>'+
    (pending||blank('transactions','目前沒有待配對轉帳','將轉出與轉入歸到不同帳戶後即可配對。'))+
    (paired?'<h3 class="sub-section-heading">已配對</h3>'+paired:'')+'</section>'+
    '<section class="panel main-panel data-panel"><div class="panel-head"><div><h2>尚未歸戶的交易</h2><p>'+data.unassigned.length+' 筆在帳戶涵蓋期間內，未計入帳戶餘額。</p></div>'+
    link('transactions','查看交易')+'</div>'+
    (missing.length?missing.map(transactionRow).join(''):blank('check','目前沒有未歸戶交易','新增帳戶後，可在此查看待歸戶的紀錄。'))+
    (data.unassigned.length>accountListLimit?'<div class="dialog-actions">'+actionButton('more-unassigned','顯示更多')+'</div>':'')+'</section>'+accountRulesPanel()+'</div>'
}

async function showTransactionHistory(id) {
  dialogContent('交易異動','<p id="history-loading" role="status">讀取異動紀錄…</p>')
  const loading=dialog.querySelector('#history-loading')
  const reasons={ manual:'手動編輯',rule:'規則變更',batch:'批次整理',csv:'CSV 匯入或撤銷',review:'手動核對','statement-upload':'上傳帳單明細',
    sync:'郵件同步',replay:'郵件重跑',trial:'試跑後匯入',retry:'重新處理郵件',restore:'備份還原' }
  const fields={
    amount:['金額',row=>fullMoney(row.amount,row.currency)],
    title:['說明',row=>row.title],day:['交易日',row=>row.day],kind:['類型',row=>kinds[row.kind]],
    category:['分類',row=>row.category || '無'],categoryRule:['分類套用',row=>row.categoryRule?'自訂規則':'原始或手動分類'],
    account:['歸戶',row=>row.account?row.account.name+(row.account.method==='rule'?'（規則）':'')+
      (row.kind==='transfer'?(row.account.direction==='in'?' · 轉入':' · 轉出'):''):'未歸戶'],
    decisions:['重複核對',row=>(row.decisions || []).map(item=>(item.decision==='merge'?'確認合併':'保留兩筆')+'（'+item.pair.replace('|','、')+'）').join('、') || '無手動決定'],
    evidence:['來源證據',row=>row.evidence.join('、')]
  }
  try {
    const result=await api('/api/transaction-history?id='+encodeURIComponent(id))
    if (!loading.isConnected || !dialog.open || result.login) return
    const activity=result.events.map(event=>{
      const a=event.before[0],b=event.after[0]
      const oneToOne=event.before.length===1 && event.after.length===1
      const differences=oneToOne?Object.entries(fields).filter(([field,[,format]])=>
        format(a)!==format(b) || (field==='categoryRule' && a.categoryRule!==b.categoryRule))
        .map(([, [label,format]])=>[label,format(a)+' → '+format(b)]):[]
      const describe=rows=>rows.map(row=>row.title+' · '+row.day+' · '+fullMoney(row.amount,row.currency)+' · '+row.evidence.length+' 筆來源').join('／') || '無交易'
      const details=differences.length?differences:[['異動前',describe(event.before)],['異動後',describe(event.after)]]
      const time=new Intl.DateTimeFormat('zh-TW',{ timeZone:'Asia/Taipei',dateStyle:'medium',timeStyle:'short' }).format(new Date(event.at))
      return '<section class="sync-run-source"><h3>'+esc(reasons[event.reason] || '帳務異動')+'</h3><p>'+esc(time)+'</p>'+kv(details)+'</section>'
    }).join('')
    dialogContent('交易異動',(activity || '<p>目前沒有異動紀錄。</p>')+'<div class="dialog-actions">'+actionButton('transaction','返回交易',id)+'</div>')
  } catch (error) { if (loading.isConnected) loading.textContent=error.message }
}

function accountForm(id='') {
  const account=model.accounts.accounts.find(item=>item.id===id)
  if (id && !account) return
  const code=account?.currency || currency
  const futureSalary=account?.salary?.day>=model.today?account.salary:null
  dialogContent(account?'編輯帳戶':'新增帳戶','<form class="editor" data-form="account" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('name','帳戶名稱',account?.name||'','maxlength="100" required')+
    selection('type','帳戶類型',Object.entries(accountLabels),account?.type||'bank')+
    selection('currency','幣別',model.currencies.map(item=>[item,item]),code)+
    formInput('opened','期初日期',account?.opened||current()+'-01','type="date" required max="'+model.today+'"')+
    formInput('opening','當日交易前餘額',fieldMoney(account?.opening ?? 0,code),'inputmode="decimal" maxlength="24" required')+
    formInput('salaryDate','下次預計入帳日（選填）',futureSalary?.day||'','type="date" min="'+model.today+'"')+
    formInput('salaryAmount','預計入帳金額（選填）',fieldMoney(futureSalary?.amount,code),'inputmode="decimal" maxlength="24"')+
    '</div><p>可用期初日期當天第一筆交易之前的餘額。預計入帳只用在現金流預估。</p><div class="dialog-actions">'+
    (account && !account.entries && !model.accounts.checks.some(check=>check.account===id)?actionButton('delete-account','移除帳戶',id):'')+submitLabel('儲存帳戶')+'</div></form>')
}

function assignAccountForm(id) {
  const entry=model.transactions.find(item=>item.id===id)
  if (!entry || entry.kind==='unclassified') return
  const choices=model.accounts.accounts.filter(item=>item.currency===entry.currency && item.opened<=entry.day)
  const assignment=model.accounts.assignments[id]
  const selected=model.accounts.skipped.includes(id)?'skip':assignment?.method==='rule'?'':assignment?.account||choices[0]?.id
  const suggestions=model.accounts.suggestions[id]
  dialogContent('設定交易歸屬','<p>'+esc(entry.title)+' · '+entry.day+' · '+fullMoney(entry.amount,entry.currency)+'</p>'+
    (suggestions?'<p class="coverage-note">規則建議 '+suggestions.map(item=>esc(accountName(item.account))+(entry.kind==='transfer'?(item.direction==='in'?'（轉入）':'（轉出）'):'')).join('、')+'</p>':'')+
    (choices.length?'<form class="editor" data-form="assign-account" data-id="'+esc(id)+'"><div class="editor-grid">'+
    '<label><span>帳戶</span><select name="account">'+renderOptions([['','依規則判斷'],['skip','不歸戶（略過規則）'],...choices.map(item=>[item.id,item.name])],selected)+'</select></label>'+
    (entry.kind==='transfer'?selection('direction','轉帳方向',[['out','轉出'],['in','轉入']],assignment?.direction||'out'):'')+
    '</div><div class="dialog-actions">'+submitLabel('儲存歸屬')+'</div></form>':'<p class="coverage-note">需要同幣別且期初日期不晚於這筆交易的帳戶。</p><div class="dialog-actions"><a class="button" href="#accounts" data-action="close">前往帳戶</a></div>'))
}

function pairTransferForm(id) {
  const { pending,candidates }=model.accounts
  const out=pending.find(item=>item.id===id)
  const matches=candidates.find(item=>item.out===id)
  if (!out || !matches) return
  const choices=matches.into.map(key=>pending.find(item=>item.id===key)).filter(Boolean)
  dialogContent('配對轉帳','<p>'+esc(accountName(out.account))+' 轉出 '+fullMoney(out.amount,out.currency)+' · '+out.day+'</p>'+
    '<form class="editor" data-form="pair-transfer" data-id="'+esc(id)+'">'+selection('into','轉入紀錄',choices.map(item=>[item.id,item.day+' · '+accountName(item.account)+' · '+item.title]),choices[0]?.id)+
    '<div class="dialog-actions">'+submitLabel('確認轉帳配對')+'</div></form>')
}

const closeLabels={
  classification:['待分類交易','sources'], duplicate:['疑似重複交易','sources'], statement:['帳單明細待比對','sources'],
  transfers:['未配對轉帳','accounts'], unassigned:['尚未歸戶交易','accounts'], bills:['有差額的帳單','bills'], balanceChecks:['有差額的帳戶餘額','balance-checks']
}

function closingPage() {
  const record=model.monthlyCloses[month]
  const label={ open:'待結帳',closed:'已確認',changed:'資料已變動，需重新確認' }[record?.state || 'open']
  const list=Object.entries(closeLabels).map(([key,[title,route]])=>{
    const count=record?.checks[key] || 0
    return '<a class="alert-row" href="#'+route+'"><span class="transaction-icon '+(count?'peach':'mint')+'">'+icon(count?'warning':'check',18)+'</span><span><strong>'+title+
      '</strong><small>'+count+' 筆</small></span>'+icon('arrow',16)+'</a>'
  }).join('')
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>'+prettyMonth(month)+'結帳清單</h2><p>'+
    (record?.count || 0)+' 筆交易 · '+label+(record?.closedAt?' · 上次確認 '+syncDate(record.closedAt):'')+'</p></div>'+
    '<span class="minor-icon">'+icon('check',19)+'</span></div>'+list+
    '<form class="editor" data-form="monthly-close"><label><span>結帳備註</span><textarea name="notes" rows="3" maxlength="1000">'+esc(record?.notes || '')+'</textarea></label>'+
    '<p>可記錄仍需追蹤的事項。當月帳務變動時會提醒重新確認。</p><div class="dialog-actions">'+
    (record?.closedAt?actionButton('reopen-month','取消確認'):'')+submitLabel(record?.closedAt?'重新確認本月':'確認本月結帳')+'</div></form></section>'
}

let wealthDay,fxYear
let planningBase='TWD'
let planningResult,planningError,planningRoute,planningVersion=0
const reportsYears = () => [...new Set([model.today.slice(0,4),...Object.keys(model.reports).map(key=>key.slice(0,4))])].sort().reverse()
const currencyOptions = () => model.currencies.map(code=>[code,code])
const quoteLabel = quote => quote.day+' · 1 '+quote.from+' = '+quote.rate+' '+quote.to+(quote.inverse?'（反向換算）':'')

function valueMetrics(items,code) {
  return '<dl class="trend-metrics planning-metrics">'+items.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+
    (value===null?'—':fullMoney(value,code))+'</dd></div>').join('')+'</dl>'
}

function wealthBody(view,saved=false) {
  if (!view) return '<p class="coverage-note">正在載入估值…</p>'
  const labels={ account:'帳戶估算',card:'最新未繳帳單',asset:'登記資產',liability:'登記負債' }
  const totals=view.totals
  const notice=view.overflow?'換算金額超出支援範圍。':view.missing.length?'部分金額無法換算（'+view.missing.join('、')+'）。補上估值日或更早的匯率後才能加總。':''
  const originals=Object.entries(view.original).map(([code,amount])=>'<div><dt>'+code+'</dt><dd>原幣淨值 '+fullMoney(amount,code)+'</dd></div>').join('')
  return valueMetrics([['資產總額',totals?.assets??null],['負債總額',totals?.liabilities??null],['估算淨值',totals?.net??null]],view.base)+
    (notice?'<p class="issue-message">'+esc(notice)+'</p>':'')+
    (originals?'<dl class="search-totals">'+originals+'</dl>':'')+
    (view.rows.length?'<div class="value-rows">'+view.rows.map(row=>'<div class="statement-row value-row"><span><strong>'+esc(row.name)+'</strong><small>'+
      labels[row.type]+' · '+row.day+(row.quote?' · '+esc(quoteLabel(row.quote)):'')+'</small></span>'+
      '<span class="fixed-amount"><strong>'+fullMoney(row.amount,row.currency)+'</strong><small>'+
      (row.converted===null?'待換算':row.currency===view.base?'':fullMoney(row.converted,view.base))+'</small></span></div>').join('')+'</div>':
      blank('wallet','尚無估值項目','建立帳戶或手動登記資產負債後會在這裡顯示。'))+
    (!saved && view.rows.length && !view.overflow?'<div class="dialog-actions">'+actionButton('save-net-worth','儲存淨值快照','',true)+'</div>':'')
}

function holdingPanel() {
  const rows=model.wealth.holdings.map(item=>'<button class="fixed-row" type="button" data-action="edit-holding" data-id="'+esc(item.id)+'">'+
    '<span class="transaction-icon '+(item.kind==='asset'?'mint':'peach')+'">'+icon('wallet',18)+'</span><span><strong>'+esc(item.name)+'</strong><small>'+
    (item.kind==='asset'?'資產':'負債')+' · '+item.values[0].day+'</small></span><span class="fixed-amount"><strong>'+
    fullMoney(item.values[0].amount,item.currency)+'</strong></span>'+icon('right',16)+'</button>').join('')
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>手動資產與負債</h2><p>登記投資市值、貸款剩餘本金或其他估值。</p></div>'+
    actionButton('new-holding','新增項目','',true)+'</div>'+(rows||blank('wallet','尚無手動登記項目','新增項目後可保留多個日期的估值。'))+'</section>'
}

function snapshotsPanel() {
  const previous=new Map()
  const changes=new Map()
  for (const row of [...model.wealth.snapshots].reverse()) {
    if (!row.totals) continue
    if (previous.has(row.base)) changes.set(row.id,row.totals.net-previous.get(row.base))
    previous.set(row.base,row.totals.net)
  }
  const rows=model.wealth.snapshots.map(item=>{
    const change=changes.get(item.id)
    return '<button class="fixed-row" type="button" data-action="view-net-worth" data-id="'+esc(item.id)+'">'+
      '<span class="transaction-icon lilac">'+icon('chart',18)+'</span><span><strong>'+item.day+' · '+item.base+'</strong><small>'+
      item.count+' 筆估值'+(change===undefined?'':' · 較上筆 '+(change>0?'+':'')+fullMoney(change,item.base))+'</small></span>'+
      '<span class="fixed-amount"><strong>'+(item.totals?fullMoney(item.totals.net,item.base):'換算未完成')+'</strong></span>'+icon('right',16)+'</button>'
  }).join('')
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>歷史淨值快照</h2><p>快照保留當時的估值與匯率。同基準幣別可比較變動。</p></div></div>'+
    (rows||blank('chart','尚無淨值快照','選擇估值日期後即可儲存。'))+'</section>'
}

function ratesPanel() {
  const rows=model.wealth.rates.map(item=>'<button class="fixed-row" type="button" data-action="edit-rate" data-id="'+esc(item.id)+'">'+
    '<span class="transaction-icon lilac">'+icon('transactions',18)+'</span><span><strong>1 '+item.from+' = '+esc(item.rate)+' '+item.to+'</strong><small>'+item.day+
    '</small></span><span></span>'+icon('right',16)+'</button>').join('')
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>手動匯率</h2><p>依估值日或交易日，使用當日或更早的最近匯率。</p></div>'+
    actionButton('new-rate','新增匯率','',true)+'</div>'+(rows||blank('transactions','尚無匯率紀錄','可新增外幣折算，例如 1 USD 換算 32.5 TWD。'))+'</section>'
}

function planningOutput() {
  let content
  const route=page()
  const result=planningRoute===route?planningResult:null
  if (planningRoute===route && planningError) content='<p class="issue-message">'+esc(planningError)+'</p>'
  else if (route==='wealth') content=wealthBody(result)
  else content=exchangeBody(result)
  return '<div id="planning-output" aria-live="polite">'+content+'</div>'
}

function wealthPage() {
  const day=wealthDay || model.today
  return '<div class="sources-page"><section class="panel main-panel data-panel"><div class="panel-head"><div><h2>淨值估算</h2><p>結合已歸戶帳簿、手動估值及每張卡的最新待繳帳單。</p></div>'+
    link('exchange-report','換算年度收支')+'</div>'+
    '<div class="section-actions planning-pickers"><label><span>估值日期</span><input class="button" type="date" id="wealth-day" aria-label="估值日期" max="'+model.today+'" value="'+esc(day)+'"></label>'+
    planningBasePicker()+'</div>'+planningOutput()+'</section>'+holdingPanel()+ratesPanel()+snapshotsPanel()+'</div>'
}

const planningBasePicker = () => '<label><span>基準幣別</span><select id="planning-base" class="button" aria-label="基準幣別">'+
  renderOptions(currencyOptions(),planningBase)+'</select></label>'

function exchangeBody(report) {
  if (!report) return '<p class="coverage-note">正在載入年度換算…</p>'
  const totals=report.totals
  const incomplete=Boolean(totals.missing || totals.overflow)
  const notice=incomplete?'<p class="issue-message">有 '+totals.missing+' 筆未能換算'+(totals.overflow?'，部分合計超出支援範圍':'')+
    '。受影響月份與年度總額暫不加總。</p>':''
  const original=Object.entries(report.originals).map(([code,row])=>'<div><dt>'+code+'</dt><dd>原幣收入 '+fullMoney(row.income,code)+' · 淨支出 '+fullMoney(row.expense,code)+'</dd></div>').join('')
  const rows=report.months.map(row=>'<tr><th scope="row">'+Number(row.month.slice(5))+' 月</th>'+
    ((row.missing || row.overflow)?'<td colspan="3">換算未完成'+(row.missing?'（'+row.missing+' 筆）':'')+'</td>':
    [row.income,row.expense,row.net].map(amount=>'<td>'+(row.count?fullMoney(amount,report.base):'—')+'</td>').join(''))+'</tr>').join('')
  const details=report.details.map(row=>'<button type="button" class="statement-row value-row exchange-row" data-action="transaction" data-id="'+esc(row.id)+'">'+
    '<span><strong>'+esc(row.title)+'</strong><small>'+row.day+' · '+(row.basis==='income'?'收入':'淨支出')+(row.quote?' · '+esc(quoteLabel(row.quote)):'')+'</small></span>'+
    '<span class="fixed-amount"><strong>'+fullMoney(row.amount,row.currency)+'</strong><small>'+
    (row.converted===null?'待換算':fullMoney(row.converted,report.base))+'</small></span></button>').join('')
  const quotes=report.quotes.map(quote=>'<div class="statement-row value-row"><strong>'+esc(quoteLabel(quote))+'</strong><small>'+quote.count+' 筆使用</small></div>').join('')
  return valueMetrics([['收入',incomplete?null:totals.income],['淨支出',incomplete?null:totals.expense],['結餘',incomplete?null:totals.net]],report.base)+notice+
    '<dl class="search-totals">'+original+'</dl><table class="annual-table"><thead><tr><th scope="col">月份</th><th scope="col">收入</th><th scope="col">淨支出</th><th scope="col">結餘</th></tr></thead>'+
    '<tbody>'+rows+'</tbody></table>'+
    (quotes?'<h3 class="sub-section-heading">使用的匯率</h3>'+quotes:'')+
    (details?'<details class="exchange-details"><summary>逐筆外幣換算</summary><div>'+details+'</div></details>':'')+
    (report.missing.length?'<h3 class="sub-section-heading">未換算的紀錄</h3>'+report.missing.map(row=>'<div class="statement-row value-row"><strong>'+
      row.day+' · '+row.currency+'</strong><small>'+row.count+' 筆</small></div>').join(''):'')
}

function exchangePage() {
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>年度多幣別換算</h2><p>原幣金額按交易日換算，保留每筆所採用的匯率日期。</p></div>'+
    link('wealth','管理匯率')+'</div><div class="section-actions planning-pickers"><label><span>年度</span><select id="fx-year" aria-label="換算年度" class="button">'+
    renderOptions(reportsYears().map(item=>[item,item+' 年']),fxYear||model.today.slice(0,4))+'</select></label>'+planningBasePicker()+'</div>'+planningOutput()+'</section>'
}

async function refreshPlanning() {
  const route=page()
  if (!model || model.login || !['wealth','exchange-report'].includes(route)) return
  const version=++planningVersion
  planningRoute=route
  planningResult=null
  planningError=''
  const update=()=>{ const output=document.querySelector('#planning-output'); if (output) output.outerHTML=planningOutput() }
  update()
  const params=new URLSearchParams({ base:planningBase, ...(route==='wealth'?{ day:wealthDay||model.today }:{ year:fxYear||model.today.slice(0,4) }) })
  try {
    const response=await api((route==='wealth'?'/api/net-worth':'/api/exchange-report')+'?'+params)
    if (page()!==route || version!==planningVersion) return
    if (response.login) { model=response; render(); return }
    planningResult=response
  } catch (error) {
    if (page()!==route || version!==planningVersion) return
    planningError=error.message
  }
  update()
}

function holdingForm(id='') {
  const item=model.wealth.holdings.find(row=>row.id===id)
  if (id && !item) return
  const latest=item?.values[0]
  const code=item?.currency || planningBase
  dialogContent(item?'更新估值':'新增資產或負債','<form class="editor" data-form="holding" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('name','項目名稱',item?.name||'','maxlength="100" required')+
    (item?'<input type="hidden" name="kind" value="'+item.kind+'"><input type="hidden" name="currency" value="'+item.currency+'"><p>'+
      (item.kind==='asset'?'資產':'負債')+' · '+item.currency+'</p>':
      selection('kind','種類',[['asset','資產'],['liability','負債']],'asset')+selection('currency','幣別',currencyOptions(),code))+
    formInput('day','估值日期',model.today,'type="date" max="'+model.today+'" required')+
    formInput('amount','估值金額',fieldMoney(latest?.amount,code),moneyInputAttrs)+'</div>'+
    '<p>同日估值會更新，其他日期的估值會保留。</p>'+
    (item && item.values.length?'<details><summary>歷史估值</summary>'+kv(item.values.map(value=>[value.day,fullMoney(value.amount,code)]))+'</details>':'')+
    '<div class="dialog-actions">'+(item?actionButton('delete-holding','移除項目',id):'')+submitLabel('儲存估值')+'</div></form>')
}

function rateForm(id='') {
  const item=model.wealth.rates.find(row=>row.id===id)
  if (id && !item) return
  dialogContent(item?'編輯匯率':'新增手動匯率','<form class="editor" data-form="exchange-rate" data-id="'+esc(id)+'"><div class="editor-grid">'+
    selection('from','來源幣別',currencyOptions(),item?.from||(planningBase==='USD'?'TWD':'USD'))+
    selection('to','換算幣別',currencyOptions(),item?.to||planningBase)+
    formInput('day','匯率日期',item?.day||model.today,'type="date" max="'+model.today+'" required')+
    formInput('rate','1 單位來源幣別可換多少',item?.rate||'',moneyInputAttrs)+'</div>'+
    '<p>例如 1 USD = 32.5 TWD，輸入 32.5。新增同日同方向匯率會更新原紀錄。</p>'+
    '<div class="dialog-actions">'+(item?actionButton('delete-rate','移除匯率',id):'')+submitLabel('儲存匯率')+'</div></form>')
}

async function showNetWorth(id) {
  dialogContent('淨值快照','<p>正在載入估值…</p>')
  const heading=dialog.querySelector('h2')
  try {
    const view=await api('/api/net-worth?id='+encodeURIComponent(id))
    if (!dialog.open || !heading.isConnected) return
    if (view.login) { model=view; dialog.close(); render(); return }
    dialogContent(view.day+' · '+view.base+' 淨值快照',wealthBody(view,true)+
      '<div class="dialog-actions">'+actionButton('delete-net-worth','移除快照',id)+'</div>')
  } catch (error) { notify(error.message) }
}

function schedulesPage() {
  const { rules,occurrences }=model.schedules
  const entries=rules.map(rule=>'<button class="fixed-row" type="button" data-action="edit-schedule" data-id="'+esc(rule.id)+'">'+
    '<span class="transaction-icon '+(rule.kind==='income'?'mint':'lilac')+'">'+icon('calendar',18)+'</span><span><strong>'+esc(rule.name)+'</strong><small>'+
    esc(accountName(rule.account))+' · 每月 '+rule.day+' 日 · '+esc(rule.start)+(rule.end?' 至 '+esc(rule.end):' 起')+'</small></span><span class="fixed-amount"><strong>'+
    (rule.currency?fullMoney(rule.amount,rule.currency):'帳戶已移除')+'</strong><small>'+(rule.kind==='income'?'入帳':'扣款')+'</small></span>'+icon('right',16)+'</button>').join('')
  const rows=occurrences.map(row=>{
    const rule=rules.find(item=>item.id===row.schedule)
    const status=row.linked?'已確認':row.stale?'配對待檢查':row.possible.length?'有 '+row.possible.length+' 筆候選':row.day<model.today?'未配對':'待發生'
    return '<div class="statement-row pairing-row"><span><strong>'+esc(rule?.name || '')+'</strong><small>'+row.day+' · '+status+'</small></span>'+
      '<strong>'+fullMoney(row.amount,row.currency)+'</strong>'+
      (row.linked?actionButton('view-schedule-link','查看配對',row.id):row.stale?actionButton('unlink-schedule','解除配對',row.id):row.possible.length?actionButton('link-schedule','確認實際交易',row.id):'')+'</div>'
  }).join('')
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>每月排程</h2><p>依帳戶幣別排定薪資、房租或其他固定收付。</p></div>'+
    (model.accounts.accounts.length?actionButton('new-schedule','新增排程','',true):link('accounts','先建立帳戶'))+'</div>'+
    (entries||blank('calendar','尚無週期排程','新增後會列入現金流預估。'))+'</section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>近期排程與配對</h2><p>確認配對後，該期預估會移除，實際交易仍保留。</p></div>'+
    link('cashflow','90 天預估')+'</div>'+(rows||blank('check','沒有近期排程','近期到期的項目會在這裡顯示。'))+'</section></div>'
}

function scheduleForm(id='') {
  const rule=model.schedules.rules.find(item=>item.id===id)
  if (id && !rule) return
  dialogContent(rule?'編輯週期排程':'新增週期排程','<form class="editor" data-form="cash-schedule" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('name','排程名稱',rule?.name||'','maxlength="100" required')+
    selection('account','排程帳戶',model.accounts.accounts.map(item=>[item.id,item.name+' · '+item.currency]),rule?.account||model.accounts.accounts[0]?.id)+
    selection('kind','收付方向',[['income','入帳'],['expense','扣款']],rule?.kind||'expense')+
    formInput('day','每月日期',rule?.day||'','type="number" min="1" max="31" required')+
    formInput('amount','每月金額',fieldMoney(rule?.amount,rule?.currency||currency),moneyInputAttrs)+
    formInput('start','起始月份',rule?.start||current(),'type="month" required')+
    formInput('end','結束月份（選填）',rule?.end||'','type="month"')+'</div>'+
    '<p>遇到較短月份會使用最後一天。候選交易須已歸至同一帳戶，日期相隔最多 7 天且金額相同。</p>'+
    '<div class="dialog-actions">'+(rule?actionButton('delete-schedule','移除排程',id):'')+submitLabel('儲存排程')+'</div></form>')
}

function scheduleLinkForm(id) {
  const row=model.schedules.occurrences.find(item=>item.id===id)
  if (!row?.possible.length) return
  const candidates=row.possible.map(id=>model.transactions.find(item=>item.id===id)).filter(Boolean)
  dialogContent('確認排程配對','<p>'+row.day+' · '+fullMoney(row.amount,row.currency)+'</p>'+
    '<form class="editor" data-form="cash-schedule-link" data-id="'+esc(id)+'">'+
    selection('entry','實際交易',candidates.map(item=>[item.id,item.day+' · '+item.title+' · '+fullMoney(item.amount,item.currency)]),candidates[0]?.id)+
    '<div class="dialog-actions">'+submitLabel('確認配對')+'</div></form>')
}

function cashflowPage() {
  const cash=model.cashflow
  const labels={ income:'預計入帳',bill:'待繳帳單',installment:'預估分期','scheduled-expense':'週期扣款' }
  const totals=Object.entries(cash.opening).map(([code,value])=>'<div class="forecast-row"><strong>'+code+'</strong><span><small>已建帳戶估算餘額 '+fullMoney(value,code)+
    '</small>'+(cash.beforeIncome[code]?'<small>'+asDate(cash.beforeIncome[code].day)+' 入帳前預估 '+fullMoney(cash.beforeIncome[code].balance,code)+'</small>':'')+
    '<strong>90 天後預估 '+fullMoney(cash.balances[code],code)+'</strong></span></div>').join('')
  const timeline=cash.events.map(item=>'<div class="statement-row pairing-row"><span><strong>'+esc(item.title)+'</strong><small>'+asDate(item.day)+' · '+labels[item.kind]+'</small></span>'+
    '<strong>'+fullMoney(item.amount,item.currency)+'</strong><small>'+ (item.balance===null?'缺少期初餘額':'預估 '+fullMoney(item.balance,item.currency))+'</small></div>').join('')
  const goals=cash.goals.map(goal=>'<button class="account-card" type="button" data-action="edit-goal" data-id="'+esc(goal.id)+'"><span class="transaction-icon lilac">'+icon('wallet',18)+'</span>'+
    '<span class="budget-body"><strong>'+esc(goal.title)+'</strong><small>'+fullMoney(goal.saved,goal.currency)+' / '+fullMoney(goal.target,goal.currency)+(goal.due?' · '+asDate(goal.due):'')+
    '</small><span class="budget-rail" aria-hidden="true"><i style="--progress:'+Math.min(100,goal.saved/goal.target*100)+'%;--budget-color:#7156e9"></i></span></span>'+
    '<small>'+(goal.remaining?'剩 '+fullMoney(goal.remaining,goal.currency):'已達標')+'</small></button>').join('')
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>90 天現金流預估</h2><p>'+asDate(cash.today)+' 至 '+asDate(cash.until)+'</p></div>'+
    '<div class="section-actions">'+link('accounts','查看帳戶')+link('schedules','週期排程')+'</div></div>'+totals+(timeline||blank('chart','沒有已知的到期事件','可在帳戶填寫下次入帳，或新增分期排程。'))+
    '<p class="coverage-note">僅估算已歸戶餘額、已設定入帳、週期收付、每張卡最新一期待繳帳單及未重疊的分期。無卡片截止日可參考的分期預估為次月 20 日。</p>'+
    (cash.omitted?'<p class="coverage-note">'+cash.omitted+' 期分期可能已在帳單內，先從預估排除。</p>':'')+'</section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>儲蓄目標</h2><p>手動更新已存金額以追蹤進度。</p></div>'+
    actionButton('new-goal','新增目標','',true)+'</div>'+(goals||blank('wallet','尚無儲蓄目標','設定目標金額與預計達成日。'))+'</section></div>'
}

function goalForm(id='') {
  const goal=model.cashflow.goals.find(item=>item.id===id)
  if (id && !goal) return
  const code=goal?.currency || currency
  dialogContent(goal?'編輯儲蓄目標':'新增儲蓄目標','<form class="editor" data-form="goal" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('title','目標名稱',goal?.title||'','maxlength="100" required')+
    selection('currency','幣別',model.currencies.map(item=>[item,item]),code)+
    formInput('target','目標金額',fieldMoney(goal?.target,code),'inputmode="decimal" maxlength="24" required')+
    formInput('saved','已存金額',fieldMoney(goal?.saved ?? 0,code),'inputmode="decimal" maxlength="24" required')+
    formInput('due','目標日期（選填）',goal?.due||'','type="date"')+'</div><div class="dialog-actions">'+
    (goal?actionButton('delete-goal','移除目標',id):'')+submitLabel('儲存目標')+'</div></form>')
}

function importHistory() {
  const rows=model.importBatches.map(batch=>'<div class="statement-row import-history-row"><span><strong>'+esc(batch.name)+'</strong><small>'+
    syncDate(batch.created)+' · '+batch.count+' 筆匯入'+(batch.undone?' · 已撤銷':' · 現有 '+batch.active+' 筆')+'</small></span>'+
    (!batch.undone && batch.active?actionButton('undo-import','撤銷此批',batch.id):'')+'</div>').join('')
  return '<section class="panel main-panel data-panel"><div class="panel-head"><div><h2>CSV 匯入紀錄</h2><p>查看及撤銷先前匯入的交易。</p></div>'+
    actionButton('import-csv','匯入 CSV','',true)+'</div>'+
    (rows||blank('transactions','尚無匯入紀錄','匯入並確認交易後，批次會出現在這裡。'))+'</section>'
}

function importForm() {
  csvPreview=null
  csvFile=null
  dialogContent('匯入交易 CSV','<p>可使用帳單雷達匯出的 CSV、下載範本，或自訂銀行欄位對應。支援 UTF-8 或 Big5，每批最多 400 筆、256 KB。選檔後先檢查欄位與疑似重複交易。</p>'+
    '<form class="editor" data-form="import-file"><label><span>選擇 CSV 檔案</span><input type="file" name="csv" accept=".csv,text/csv" required></label>'+
    '<div class="dialog-actions"><a class="button" href="/api/import-template.csv" download>下載 CSV 範本</a>'+submitLabel('預覽交易')+'</div></form>')
}

const csvFieldOptions=[
  ['date','交易日期'],['title','交易說明'],['kind','交易類型'],['amount','單欄金額'],
  ['debit','支出／借方欄'],['credit','收入／貸方欄'],['category','分類（選填）'],['currency','幣別欄（選填）'],['card','卡片末四碼（選填）']
]

function csvTemplatesPanel() {
  if (!model.csvTemplates.length) return ''
  return '<section class="panel main-panel data-panel"><div class="panel-head"><div><h2>銀行 CSV 欄位範本</h2><p>在匯入 CSV 時可選用已儲存的欄位對應。</p></div></div>'+
    model.csvTemplates.map(template=>'<div class="statement-row import-history-row"><strong>'+esc(template.name)+'</strong>'+
      actionButton('delete-csv-template','移除範本',template.id)+'</div>').join('')+'</section>'
}

function mappingForm(mapping={},selected='') {
  if (!csvFile) return
  const columns=csvFile.columns.filter(item=>item.label.length && csvFile.columns.filter(other=>other.label===item.label).length===1)
    .map(item=>[item.label,item.label+(item.samples[0]?' · '+item.samples[0]:'')])
  const option=(key,label,choices,chosen)=>'<label><span>'+label+'</span><select name="'+key+'">'+renderOptions([['','不指定'],...choices],chosen||'')+'</select></label>'
  const mode=mapping.mode || 'split'
  dialogContent('對應銀行 CSV 欄位','<p>'+esc(csvFile.name)+' · 可依欄名與樣本值選擇要匯入的欄位。</p>'+
    '<form class="editor" data-form="import-mapping">'+(model.csvTemplates.length?'<label><span>使用欄位範本</span><select id="csv-template">'+
      renderOptions([['','自行對應'],...model.csvTemplates.map(item=>[item.id,item.name])],selected)+'</select></label>':'')+
    '<div class="editor-grid">'+
    selection('dateFormat','日期格式',[['auto','西元年／月／日或 YYYYMMDD'],['roc','民國年／月／日'],['dmy','日／月／年'],['mdy','月／日／年']],mapping.dateFormat||'auto')+
    selection('mode','金額方式',[['split','借貸分欄'],['signed','單欄，負數是支出'],['reverse','單欄，正數是支出'],['kind','以交易類型欄判斷']],mode)+
    selection('defaultCurrency','預設幣別',model.currencies.map(code=>[code,code]),mapping.defaultCurrency||currency)+
    csvFieldOptions.map(([key,label])=>{
      const single=key==='amount' || key==='kind'
      const dual=key==='debit' || key==='credit'
      const hide=(mode==='split' && single) || (mode!=='split' && dual) || (mode!=='kind' && key==='kind')
      return '<div class="mapping-field" data-map-field="'+key+'" '+(hide?'hidden':'')+'>'+option(key,label,columns,mapping.columns?.[key])+'</div>'
    }).join('')+'</div>'+
    formInput('templateName','儲存範本名稱（選填）','','maxlength="100"')+'<p>同名範本會更新。</p>'+
    '<div class="dialog-actions">'+actionButton('import-csv','重新選檔')+submitLabel('預覽對應結果')+'</div></form>')
}

function showImportPreview(preview,mapping,templateId='') {
  if (preview.login) { model=preview; dialog.close(); render(); return }
  csvPreview={ ...csvFile,...preview,mapping,templateId }
  const counts=Object.fromEntries(['ready','duplicate','error'].map(status=>[status,preview.rows.filter(row=>row.status===status).length]))
  const rows=preview.rows.map(row=>{
    const { entry }=row
    const label=entry ? entry.title || '未命名交易' : row.title || '無法匯入'
    const summary=entry ? entry.day+' · '+kinds[entry.kind]+' · '+fullMoney(entry.amount,entry.currency) : row.reason
    const status={ ready:'可匯入', duplicate:'疑似重複', error:'欄位有誤' }[row.status]
    return '<label class="import-preview-row'+(entry?'':' invalid')+'"><input type="checkbox" name="line" value="'+row.line+'" '+
      (row.status==='ready'?'checked':entry?'':'disabled')+'><span><strong>'+esc(label)+'</strong><small>第 '+row.line+' 列 · '+esc(summary)+'</small></span>'+
      '<em class="bill-status '+(row.status==='ready'?'payment-paid':'payment-soon')+'">'+status+'</em></label>'
  }).join('')
  dialogContent('確認匯入交易','<p>'+esc(csvPreview.name)+' · '+counts.ready+' 筆可匯入、'+counts.duplicate+' 筆疑似重複、'+counts.error+' 筆欄位有誤。請勾選要保留的資料列。</p>'+
    '<form class="editor" data-form="import-confirm"><div class="import-preview-list">'+rows+'</div><div class="dialog-actions">'+
    actionButton('import-csv','重新選檔')+actionButton('map-csv','對應欄位')+(counts.ready+counts.duplicate?submitLabel('確認匯入'):'')+'</div></form>')
}

async function readCsvText(file) {
  const bytes=await file.arrayBuffer()
  try { return new TextDecoder('utf-8',{ fatal:true }).decode(bytes) }
  catch { return new TextDecoder('big5',{ fatal:true }).decode(bytes) }
}

async function previewImport(file,form) {
  if (!file?.size || file.size>256*1024) { notify('請選擇 256 KB 以內的 CSV'); return }
  const submit=form.querySelector('[type="submit"]')
  submit.disabled=true
  try {
    const csv=await readCsvText(file)
    const info=await api('/api/import/columns',{ csv })
    if (!form.isConnected || !dialog.open) return
    if (info.login) { model=info; dialog.close(); render(); return }
    csvFile={ csv,name:file.name,columns:info.columns }
    if (!info.standard) { mappingForm(); return }
    const preview=await api('/api/import/preview',{ csv })
    if (form.isConnected && dialog.open) showImportPreview(preview)
  } catch (error) { notify(error instanceof TypeError?'請使用 UTF-8 或 Big5 編碼的 CSV':error.message) }
  finally { submit.disabled=false }
}

async function previewMapping(fields,form) {
  if (!csvFile) return
  const submit=form.querySelector('[type="submit"]')
  submit.disabled=true
  const { mode,dateFormat,defaultCurrency,templateName,...columns }=Object.fromEntries(fields)
  const include=new Set(['date','title','category','currency','card',...(mode==='split'?['debit','credit']:mode==='kind'?['kind','amount']:['amount'])])
  const mapping={ mode,dateFormat,defaultCurrency,columns:Object.fromEntries(Object.entries(columns).filter(([key,value])=>include.has(key) && value)) }
  try {
    const preview=await api('/api/import/preview',{ csv:csvFile.csv,mapping })
    if (!form.isConnected || !dialog.open) return
    let templateId=form.querySelector('#csv-template')?.value || ''
    const saved=model.csvTemplates.find(item=>item.id===templateId)?.mapping
    if (saved && (['mode','dateFormat','defaultCurrency'].some(key=>saved[key]!==mapping[key]) ||
      Object.keys(saved.columns).length!==Object.keys(mapping.columns).length ||
      Object.entries(saved.columns).some(([key,value])=>mapping.columns[key]!==value))) templateId=''
    if (templateName.trim() && !preview.login) {
      const next=await api('/api/csv-template',{ name:templateName,mapping })
      if (next.login) { model=next; dialog.close(); render(); return }
      model.csvTemplates=next.csvTemplates
      templateId=next.csvTemplates.find(item=>item.name===templateName.trim())?.id || ''
      notify('已儲存銀行 CSV 範本')
    }
    if (form.isConnected && dialog.open) showImportPreview(preview,mapping,templateId)
  } catch (error) { notify(error.message) }
  finally { submit.disabled=false }
}

function installmentsPage() {
  const { plans,forecast }=model.installments
  const months=forecast.map(row=>'<div class="forecast-row"><strong>'+prettyMonth(row.month)+'</strong><span>'+
    (row.count?Object.entries(row.totals).map(([code,value])=>'<strong>'+fullMoney(value,code)+'</strong>').join(''):'<small>無排定分期</small>')+'</span></div>').join('')
  const details=plans.map(plan=>'<button class="fixed-row" type="button" data-action="edit-installment" data-id="'+esc(plan.id)+'">'+
    '<span class="transaction-icon lilac">'+icon('credit',18)+'</span><span><strong>'+esc(plan.title)+'</strong><small>'+
    (plan.card?'•••• '+esc(plan.card)+' · ':'')+(plan.remaining?'下一期 '+prettyMonth(plan.next)+' · 剩 '+plan.remaining+' 期':'排程已到期')+
    '</small></span><span class="fixed-amount"><strong>'+fullMoney(plan.amount,plan.currency)+'／期</strong><small>預估剩餘 '+fullMoney(plan.total,plan.currency)+'</small></span>'+
    icon('right',16)+'</button>').join('')
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>六個月預測</h2><p>依排程預估每期金額，按幣別分開加總。</p></div>'+
    '<span class="minor-icon">'+icon('chart',19)+'</span></div>'+months+'</section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>分期計畫</h2><p>'+plans.filter(plan=>plan.remaining).length+' 筆進行中 · 預測不會另計入收支。</p></div>'+
    link('bills','回信用卡帳單')+'</div>'+(details||blank('credit','尚無分期計畫','新增計畫後可查看剩餘期數和未來逐月金額。'))+'</section></div>'
}

function installmentForm(id='',statementId='') {
  const plan=model.installments.plans.find(item=>item.id===id)
  if (id && !plan) return
  const bill=statementId && model.bills.find(item=>item.reconciliation?.rows.some(row=>row.id===statementId))
  const line=bill && bill.reconciliation.rows.find(item=>item.id===statementId && item.type==='分期')
  const code=plan?.currency || (line && bill.currency) || currency
  dialogContent(plan?'編輯分期計畫':'新增分期計畫','<form class="editor" data-form="installment" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('title','分期名稱',plan?.title||(line && line.title)||'','maxlength="120" required')+
    formInput('amount','每期金額',fieldMoney(plan?.amount ?? (line?line.amount:undefined),code),'inputmode="decimal" maxlength="24" required')+
    selection('currency','幣別',model.currencies.map(value=>[value,value]),code)+
    formInput('card','卡片末四碼（選填）',plan?.card||(line && bill.card)||'','inputmode="numeric" pattern="[0-9]{4}" maxlength="4"')+
    formInput('start','第一筆計入的期別',plan?.start||(line?monthOffset(bill.period,1):current()),'type="month" required')+
    formInput('periods','從該期起計入的期數',plan?.periods||'','type="number" min="1" max="120" required')+
    '</div><p>如果已繳過幾期，可以從下一筆預計入帳的期別開始填剩餘期數。</p><div class="dialog-actions">'+
    (plan?actionButton('delete-installment','移除計畫',id):'')+submitLabel('儲存分期')+'</div></form>')
}

const alertShortcut = () => '<a class="button alert-shortcut" id="alert-shortcut" href="#alerts" aria-label="通知中心'+
  (model.alerts.length?'，'+model.alerts.length+' 則待處理':'')+'">'+icon('bell',18)+(model.alerts.length?'<span>'+model.alerts.length+'</span>':'')+'</a>'

function alertList() {
  const rows=model.alerts.map(item=>{
    let title,summary
    if (item.type==='budget') {
      title=item.category+(item.level==='exceeded'?(item.spent>item.limit?' 已超支':' 已達預算'):' 接近預算')
      summary='已用 '+fullMoney(item.spent,item.currency)+'／'+fullMoney(item.limit,item.currency)
    } else if (item.type==='bill') {
      title=sourceName(item.source)+' •••• '+item.card+(item.level==='overdue'?' 已過截止日':' 即將到期')
      summary=item.days<0?'已逾 '+Math.abs(item.days)+' 天':item.days===0?'今天到期':'剩 '+item.days+' 天'
    } else if (item.type==='recurring') {
      title=item.title+(item.level==='missing'?' 可能漏扣':' 可能重複扣款')
      summary='預計 '+item.due+(item.count?' · '+item.count+' 筆相符扣款':' · 寬限期內無相符扣款')
    } else {
      title=sourceName(item.source)+' 同步需檢查'
      summary=[item.streak?'連續 '+item.streak+' 次同步失敗':'',item.failures?item.failures+' 筆解析異常':''].filter(Boolean).join(' · ')
    }
    return '<a class="alert-row" href="#'+item.route+'"><span class="transaction-icon peach">'+icon('warning',18)+'</span><span><strong>'+esc(title)+'</strong><small>'+esc(summary)+'</small></span>'+icon('arrow',16)+'</a>'
  }).join('')
  return '<div id="active-alerts">'+(rows||blank('check','目前沒有待處理提醒','預算、帳單、來源與扣款異常會在這裡顯示。'))+'</div>'
}

function deviceControls() {
  const supported='serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  const label=deviceEnabled?'已啟用此裝置推播':'尚未啟用裝置推播'
  const detail=!model.pushKey?'目前可在 App 查看提醒。部署設定完成後，可啟用關閉 App 仍可接收的裝置推播。':
    !supported?'此瀏覽器目前無法註冊裝置推播。':'啟用後，帳單雷達可在 App 關閉時透過瀏覽器推播通知此裝置。'
  return '<div id="device-controls" class="device-controls"><div><strong>'+label+'</strong><p>'+detail+'</p></div>'+
    (model.pushKey && supported?actionButton(deviceEnabled?'disable-push':'enable-push',deviceEnabled?'停用此裝置':'啟用裝置推播','',!deviceEnabled):'')+'</div>'
}

function alertsPage() {
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>待處理提醒</h2><p>查看預算進度、帳單到期與扣款、同步異常。</p></div><span class="minor-icon">'+icon('bell',18)+'</span></div>'+
    alertList()+deviceControls()+'</section>'
}

async function refreshAlerts() {
  if (!model || model.login || busy || document.hidden) return
  try {
    const result=await api('/api/alerts')
    if (!result.alerts || busy || !model || model.login) return
    model.alerts=result.alerts
    for (const [selector,markup] of [['#alert-shortcut',alertShortcut()],['#active-alerts',alertList()]]) {
      const old=document.querySelector(selector)
      if (!old || old.contains(document.activeElement)) continue
      const template=document.createElement('template')
      template.innerHTML=markup
      old.replaceWith(template.content.firstElementChild)
    }
  } catch {}
}

async function refreshDevice() {
  if (!model?.pushKey || !('serviceWorker' in navigator) || !('PushManager' in window)) return
  const registration=await navigator.serviceWorker.getRegistration()
  deviceEnabled=Boolean(await registration?.pushManager?.getSubscription())
  const control=document.querySelector('#device-controls')
  if (control && !control.contains(document.activeElement)) control.outerHTML=deviceControls()
}

async function changePush(enable) {
  if (busy || !model.pushKey) return
  busy=true
  const button=document.querySelector('#device-controls button')
  if (button) button.disabled=true
  let newlyCreated
  try {
    if (enable && await Notification.requestPermission()!=='granted') throw new Error('未取得此裝置的通知權限')
    await navigator.serviceWorker.register('/sw.js')
    const registration=await navigator.serviceWorker.ready
    let subscription=await registration.pushManager.getSubscription()
    if (enable && !subscription) {
      const key=Uint8Array.from(atob(model.pushKey.replaceAll('-','+').replaceAll('_','/')),character=>character.charCodeAt(0))
      subscription=await registration.pushManager.subscribe({ userVisibleOnly:true,applicationServerKey:key })
      newlyCreated=subscription
    }
    if (subscription) {
      const response=await api('/api/push',{ action:enable?'add':'remove',subscription:subscription.toJSON() })
      if (response.login) { model=response; throw new Error('請重新登入後再設定裝置推播') }
      model=response
      if (!enable) await subscription.unsubscribe()
    }
    deviceEnabled=enable
    notify(enable?'已啟用此裝置推播':'已停用此裝置推播')
  } catch (error) {
    if (newlyCreated) await newlyCreated.unsubscribe().catch(()=>{})
    notify(error.message)
  } finally { busy=false; render() }
}

function transactionForm(id='') {
  const entry=model.transactions.find(row=>row.id===id)
  if (id && !entry) return
  const code=entry?.currency || currency
  const editableKinds=Object.entries(kinds).filter(([kind])=>kind!=='unclassified' || entry?.kind===kind || entry?.correction?.kind===kind)
  const defaultDay = month===current()?model.today:month+'-01'
  dialogContent(entry?(isLocalTransaction(entry)?'編輯交易':'更正交易'):'補登交易',
    (entry && !isLocalTransaction(entry)?'<p>更正會更新收支與報表，原始來源證據會保留。</p>':'')+
    '<form class="editor" data-form="transaction" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('title','交易說明',entry?.title||'','maxlength="120" required')+
    formInput('day','交易日期',entry?.day||defaultDay,'type="date" required max="'+model.today+'"')+
    formInput('amount','金額',fieldMoney(entry?.amount,code),'inputmode="decimal" required maxlength="24"')+
    selection('currency','幣別',model.currencies.map(item=>[item,item]),code)+
    selection('kind','交易類型',editableKinds,entry?.kind||'expense')+
    selection('category','支出分類',model.categories.map(item=>[item,item]),entry?.category||'其他支出')+
    formInput('card','卡片末四碼（選填）',entry?.card||'','inputmode="numeric" pattern="[0-9]{4}" maxlength="4"')+
    '</div><div class="dialog-actions">'+(entry && isLocalTransaction(entry)?actionButton('delete-transaction',entry.source==='csv'?'刪除此筆匯入':'刪除補登',id):'')+submitLabel('儲存交易')+'</div></form>')
}
function subscriptionForm(id='') {
  const item=model.subscriptions.find(row=>row.id===id)
  if (id && !item) return
  const code=item?.currency || currency
  dialogContent(item?'編輯固定支出':'新增固定支出','<form class="editor" data-form="subscription" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('title','名稱',item?.title||'','maxlength="120" required')+
    formInput('day','每月扣款日',item?.day||'','type="number" min="1" max="31" required')+
    formInput('amount','預估金額',fieldMoney(item?.amount,code),'inputmode="decimal" required maxlength="24"')+
    selection('currency','幣別',model.currencies.map(value=>[value,value]),code)+
    '</div><p>可用交易中的店家名稱作為名稱，方便比對最近扣款。遇到較短的月份會用當月最後一天。</p><div class="dialog-actions">'+
    (item?actionButton('delete-subscription','停止追蹤',id):'')+submitLabel('儲存固定支出')+'</div></form>')
}
function reconciliation(bill) {
  const detail=bill.reconciliation
  if (!detail) return ''
  const labels={ matched:'已配對', backfilled:'已補登', review:'待核對',ignored:'已略過' }
  const line = (row,target,state) => '<'+(target?'button type="button" class="statement-row" '+target:'div class="statement-row"')+
    '><span><strong>'+esc(row.title)+'</strong><small>'+row.day+(row.type?' · '+esc(row.type):row.kind==='refund'?' · 退款':'')+'</small></span><strong>'+
    fullMoney(row.kind==='refund'?-row.amount:row.amount,bill.currency)+'</strong><em class="bill-status '+(state==='待核對'?'payment-soon':'')+'">'+state+'</em></'+(target?'button':'div')+'>'
  return '<h3>帳單對帳</h3>'+kv([['明細淨額',fullMoney(detail.net,bill.currency)],['應繳與明細差額',fullMoney(detail.difference,bill.currency)],
    ...(bill.start?[['結帳涵蓋',bill.start+' 至 '+bill.end]]:[])])+
    (detail.difference?'<p>差額可能來自前期餘額、已繳款或未列出的調整。</p>':'')+
    '<div class="statement-table">'+detail.rows.map(row=>{
      const index=model.review.findIndex(item=>item.type==='statement' && item.entry.id===row.id)
      const target=row.transactionId?'data-action="transaction" data-id="'+esc(row.transactionId)+'"':index>=0?'data-action="review" data-id="'+index+'"':''
      return line(row,target,labels[row.status])+(row.reviewed?'<div class="section-actions">'+
        actionButton('reset-statement-review','重新核對 '+esc(row.title),row.id)+'</div>':'')
    }).join('')+'</div>'+
    (bill.start?'<h3>結帳區間內未配對的交易</h3>'+(detail.unmatched.length?
      '<div class="statement-table">'+detail.unmatched.map(row=>line(row,'data-action="transaction" data-id="'+esc(row.id)+'"','未列入')).join('')+'</div>':'<p>目前沒有未配對的交易。</p>'):
      '<p class="coverage-note">帳單提供結帳起迄日後，會列出該區間內未配對的交易。</p>')
}
function showBill(id) {
  const bill = model.bills.find(row=>row.mail===id)
  if (!bill) return
  const { state,method,date,mail,noticeCandidates }=bill.paymentStatus
  const isPaid=state==='paid'
  const manual=isPaid && method==='manual'
  const rows=[['卡片末四碼',bill.card],['帳單期別',prettyMonth(bill.period)],['應繳金額',fullMoney(bill.amount,bill.currency)],['繳款截止日',bill.due],
    ['繳款狀態',paymentLabel(bill)+(isPaid?(manual?' · 手動標記':' · 繳款通知'):'')],
    ...(isPaid?[['繳款紀錄日',date]]:[]),...(mail?[['繳款通知 ID',mail]]:[]),
    ['涵蓋範圍',bill.coverage==='details'?'包含 '+bill.count+' 筆帳單明細':'僅帳單總額，明細涵蓋依交易通知'],
    ...(bill.detailSource==='csv'?[['明細來源','郵件 CSV 附件']]:[]),
    ...(bill.detailSource==='upload'?[['明細來源',bill.detailOrigin==='pdf'?'由 PDF 整理':'手動上傳 CSV']]:[]),
    ['來源',sourceName(bill.source)],['郵件 ID',bill.mail]]
  const reminder=['soon','pending'].includes(state)?'<a class="button" href="/api/reminder.ics?bill='+encodeURIComponent(bill.key)+'" download>'+icon('calendar',16)+'下載日曆提醒</a>':''
  dialogContent(cardName(bill),kv(rows)+
    (bill.detailIssue?'<p class="issue-message">'+esc(bill.detailIssue)+(bill.coverage==='details'?' · 顯示上次讀取的明細':'')+'</p>':'')+
    (noticeCandidates>1?'<p class="issue-message">有多封可能的繳款通知，請確認實際繳款狀態。</p>':'')+
    '<div class="dialog-actions">'+reminder+
      (bill.coverage==='total' || bill.detailSource==='upload'?actionButton('statement-upload',bill.detailSource==='upload'?'更換明細 CSV':'上傳明細 CSV',id):'')+
      (model.statementPdfEnabled && (bill.coverage==='total' || bill.detailSource==='upload')?actionButton('statement-pdf','從 PDF 擷取明細',id):'')+
      (bill.detailSource==='upload'?actionButton('remove-statement-upload','移除上傳明細',id):'')+
      (isPaid?actionButton(manual?'bill-auto':'bill-open',manual?'取消手動標記':'標記待繳',bill.key):
      state==='no-due'?'':actionButton('bill-paid','標記已繳',bill.key,true))+
      (bill.paymentStatus.overridden?actionButton('bill-auto','恢復依通知判斷',bill.key):'')+'</div>'+
    (reminder?'<p class="coverage-note">支援的裝置行事曆匯入後，可在截止前 3 天及 1 天提醒。</p>':'')+reconciliation(bill)+
    (bill.reconciliation?.rows.some(row=>row.type==='分期')?'<div class="dialog-actions">'+bill.reconciliation.rows.filter(row=>row.type==='分期')
      .map(row=>actionButton('plan-bill-row','規劃分期 · '+esc(row.title),row.id)).join('')+'</div>':''))
}
let statementUploadPreview
let statementPdfDraft
function statementUploadForm(id) {
  const bill=model.bills.find(item=>item.mail===id)
  if (!bill) return
  dialogContent('上傳帳單明細',kv([['帳單期別',prettyMonth(bill.period)],['卡片末四碼',bill.card],['幣別',bill.currency]])+
    '<p>CSV 須包含交易日期、交易說明、類型、金額與幣別。可用同一期帳單的銀行匯出資料。</p>'+
    '<form class="editor" data-form="statement-upload" data-id="'+esc(id)+'"><label><span>選擇明細 CSV</span>'+
    '<input type="file" name="csv" accept=".csv,text/csv" required></label>'+
    '<div class="dialog-actions">'+actionButton('bill','返回帳單',id)+submitLabel('預覽帳單對帳')+'</div></form>')
}

async function previewStatementUpload(form,file) {
  if (!file?.size || file.size>256*1024) { notify('請選擇 256 KB 以內的 CSV'); return }
  const submit=form.querySelector('[type="submit"]')
  submit.disabled=true
  try {
    const { id }=form.dataset
    const csv=await readCsvText(file)
    await showStatementUploadPreview(form,{ id,csv },file.name)
  } catch (error) {
    notify(error instanceof TypeError?'請使用 UTF-8 或 Big5 編碼的 CSV':error.message)
  } finally { submit.disabled=false }
}

async function showStatementUploadPreview(form,payload,name) {
  const preview=await api('/api/statement-csv/preview',payload)
  if (!form.isConnected || !dialog.open || preview.login) return
  statementUploadPreview={ ...payload,revision:preview.revision }
  const bill=model.bills.find(item=>item.mail===payload.id)
  const labels={ matched:'已配對',backfilled:'將補登',review:'待核對',ignored:'已略過' }
  const rows=preview.rows.map(row=>'<div class="statement-row"><span><strong>'+esc(row.title)+'</strong><small>'+esc(row.day)+
    '</small></span><strong>'+fullMoney(row.kind==='refund'?-row.amount:row.amount,bill.currency)+'</strong>'+
    '<em class="bill-status">'+labels[row.status]+'</em></div>').join('')
  dialogContent('預覽帳單對帳','<p>'+esc(name)+'</p>'+kv([
    ['明細淨額',fullMoney(preview.net,bill.currency)],['應繳與明細差額',fullMoney(preview.difference,bill.currency)]
  ])+'<div class="statement-table">'+rows+'</div><div class="dialog-actions">'+
    (payload.origin==='pdf'?actionButton('edit-pdf-rows','返回編輯明細'):actionButton('statement-upload','重新選檔',payload.id))+
    actionButton('confirm-statement-upload','確認匯入明細',payload.id,true)+'</div>')
}

function statementPdfForm(id) {
  dialogContent('從 PDF 擷取明細','<p>請選擇同一期未加密帳單。每份 PDF 最多 2 MB、20 頁。'+
    (model.statementOcrEnabled?'每次最多辨識 5 頁掃描影像。':'請選擇可選取文字的 PDF。')+'</p>'+
    '<form class="editor" data-form="statement-pdf" data-id="'+esc(id)+'"><label><span>選擇 PDF</span>'+
    '<input name="pdf" type="file" accept=".pdf,application/pdf" required></label>'+
    (model.statementOcrEnabled?'<label class="editor-check"><input name="forceOcr" type="checkbox">'+
      '<span>整份使用影像辨識（適用於能選取頁首文字的掃描檔）</span></label>':'')+
    '<div class="dialog-actions">'+actionButton('bill','返回帳單',id)+submitLabel('擷取文字')+'</div></form>')
}

function editStatementPdfRows() {
  if (!statementPdfDraft) return
  const { id,name,text,csv,suggested,skipped,ocrPages,unreadPages }=statementPdfDraft
  dialogContent('檢查 PDF 明細','<p>'+esc(name)+' · 建議 '+suggested+' 筆，'+skipped+' 行日期開頭的文字待整理。</p>'+
    (ocrPages?'<p>已對 '+ocrPages+' 頁進行影像辨識。請逐筆比對原帳單的日期、金額和幣別。</p>':'')+
    (unreadPages?'<p class="issue-message">有 '+unreadPages+' 頁沒有讀到文字，請檢查是否需要手動補入。</p>':'')+
    '<p>請和原帳單核對每筆交易的類型與幣別。可編輯 CSV、新增資料列，再預覽對帳。</p>'+
    '<details'+(!suggested?' open':'')+'><summary>查看擷取的 PDF 文字</summary><pre class="format-example">'+esc(text)+'</pre></details>'+
    '<form class="editor" data-form="pdf-rows" data-id="'+esc(id)+'"><label><span>明細 CSV</span>'+
    '<textarea name="csv" rows="9" required>'+esc(csv)+'</textarea></label>'+
    '<div class="dialog-actions">'+actionButton('statement-pdf','重新選擇 PDF',id)+submitLabel('預覽帳單對帳')+'</div></form>')
}

async function extractStatementPdfForm(form,file,forceOcr) {
  if (!file?.size || file.size>2*1024*1024) { notify('請選擇 2 MB 以內的 PDF'); return }
  const submit=form.querySelector('[type=submit]')
  submit.disabled=true
  submit.textContent='擷取中…'
  form.setAttribute('aria-busy','true')
  try {
    const pdf=await new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.onerror=()=>reject(new Error('無法讀取 PDF'))
      reader.readAsDataURL(file)
    })
    const id=form.dataset.id
    const extracted=await api('/api/statement-pdf/extract',{ id,pdf,forceOcr })
    if (!form.isConnected || !dialog.open || extracted.login) return
    statementPdfDraft={ ...extracted,id,name:file.name }
    editStatementPdfRows()
  } catch (error) { if (form.isConnected) notify(error.message) }
  finally {
    submit.disabled=false
    submit.textContent='擷取文字'
    form.removeAttribute('aria-busy')
  }
}

let restoreSelection
const backupSections={
  messages:'來源通知',manual:'補登與匯入交易',edits:'交易更正',decisions:'重複通知核對',classifications:'入帳分類',
  statementDecisions:'帳單對帳',billPayments:'繳款狀態',subscriptions:'固定支出',budgets:'分類預算',categoryRules:'分類規則',
  importBatches:'匯入批次',installments:'分期計畫',accounts:'帳戶',accountAssignments:'交易歸戶',accountPairs:'轉帳配對',
  monthlyCloses:'月底結帳',cashGoals:'儲蓄目標',csvTemplates:'CSV 範本',balanceChecks:'餘額核對',splits:'交易拆分',
  advances:'代墊',repayments:'還款配對',accountRules:'歸戶規則',projects:'專案',transactionLabels:'專案與標籤',
  holdings:'資產與負債',exchangeRates:'匯率',netWorthSnapshots:'淨值快照',cashSchedules:'週期現金流',
  scheduleLinks:'排程配對',sourceSettings:'來源設定'
}

async function showBackups(create=false) {
  dialogContent('備份版本','<p id="backups-loading" role="status">'+(create?'建立備份中…':'載入備份版本…')+'</p>')
  const loading=dialog.querySelector('#backups-loading')
  try {
    const result=await api('/api/backups',create?{}:undefined)
    if (!loading.isConnected || !dialog.open || result.login) return
    const rows=result.versions.map(version=>'<section class="sync-run-source"><h3>'+
      (version.kind==='daily'?'每日備份 · '+esc(version.id.slice(6)):'手動備份')+'</h3><p>'+
      esc(new Intl.DateTimeFormat('zh-TW',{ timeZone:'Asia/Taipei',dateStyle:'medium',timeStyle:'short' }).format(new Date(version.created)))+
      ' · '+Math.ceil(version.bytes/1024)+' KB</p><div class="section-actions">'+
      '<a class="button" href="/api/backup-version?id='+encodeURIComponent(version.id)+'" download>下載</a>'+
      actionButton('preview-version','預覽還原',version.id)+'</div></section>').join('')
    dialogContent('備份版本','<p>版本存在此部署。保留最近 14 份每日備份與 10 份手動備份。</p>'+
      '<div class="section-actions">'+actionButton('create-backup','建立手動備份','',true)+'</div>'+
      (rows || '<p>目前沒有備份版本。</p>'))
    if (create) notify('已建立手動備份')
  } catch (error) { if (loading.isConnected) loading.textContent=error.message }
}

async function previewRestore(selection,label) {
  dialogContent('還原試跑','<p id="restore-loading" role="status">比對備份與現有帳務…</p>')
  const loading=dialog.querySelector('#restore-loading')
  try {
    const result=await api('/api/restore-preview',selection)
    if (!loading.isConnected || !dialog.open || result.login) return
    restoreSelection={ selection,label,revision:result.revision }
    const rows=Object.entries(result.sections).filter(([,counts])=>counts.added || counts.retained)
      .map(([section,counts])=>[backupSections[section] || esc(section),'加入 '+counts.added+' 筆 · 保留 '+counts.retained+' 筆'])
    dialogContent('還原試跑','<p>'+esc(label)+'</p>'+
      kv([['將加入（共計）',result.added],['將保留既有紀錄（共計）',result.retained],...rows])+
      '<div class="dialog-actions">'+actionButton(selection.id?'backup-versions':'restore','返回')+
      actionButton('refresh-restore','重新比對')+actionButton('confirm-restore','合併還原','',true)+'</div>')
  } catch (error) {
    if (loading.isConnected) {
      loading.textContent=error.message
      loading.insertAdjacentHTML('afterend','<div class="dialog-actions">'+actionButton(selection.id?'backup-versions':'restore','返回')+'</div>')
    }
  }
}

function restoreForm() {
  dialogContent('合併還原備份','<p>匯入相同模式及來源 ID 匯出的帳務備份。若已有相同識別碼的紀錄，會保留工作區內的版本。備份包含原始財務通知內容。</p>'+
    '<form class="editor" data-form="restore"><label><span>選擇 JSON 備份</span><input type="file" name="backup" accept="application/json,.json" required></label>'+
    '<div class="dialog-actions">'+submitLabel('預覽還原')+'</div></form>')
}
function showReview(index) {
  const item = model.review[index]
  if (!item) return
  const choice = (value,label,other='',primary=false) => '<button class="button '+(primary?'primary':'')+'" data-action="resolve" data-index="'+index+'" data-choice="'+value+'" data-other="'+esc(other)+'">'+label+'</button>'
  const options = item.type==='classification'
    ? '<p>確認這筆入帳的用途。選擇後會重新計算交易月份的收支。</p><div class="dialog-actions">'+choice('transfer','列為轉帳')+choice('income','列為收入','',true)+'</div>'
    : item.type==='statement'
    ? (item.options.length?'<p>核對下列候選，可連結到已有的交易。</p>':'<p>目前沒有可連結的交易。確認這筆明細是否需要補登。</p>')+
      item.options.map(option=>kv([['可能相同',option.title+' · '+sourceName(option.source)],['日期',option.day],['通知 ID',option.mail]])+
        '<div class="dialog-actions">'+choice(esc(option.id),'連結這筆交易')+'</div>').join('')+
      '<div class="dialog-actions">'+choice('ignore','略過這筆明細')+choice('add','補登交易','',true)+'</div>'
    : '<p>比對通知後，確認各候選是否為同一筆交易。</p>'+item.options.map(option=>kv([['候選',option.title+' · '+sourceName(option.source)],['日期',option.day],['通知 ID',option.mail]])+'<div class="dialog-actions">'+choice('separate','保留兩筆',option.id)+choice('merge','確認合併',option.id,true)+'</div>').join('')
  dialogContent(item.entry.title,kv([['金額',fullMoney(item.entry.amount,item.entry.currency)],['來源',sourceName(item.entry.source)],['日期',item.entry.day]])+options)
}
function notify(message) {
  const target = document.querySelector('#toast')
  target.innerHTML = icon('inbox',18)+'<span>'+esc(message)+'</span>'
  target.classList.add('visible')
  clearTimeout(toastTimeout)
  toastTimeout = setTimeout(()=>target.classList.remove('visible'),3800)
}
async function api(path='/api/dashboard', payload) {
  const response = await fetch(path,payload ? { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(payload) } : {})
  const result = await response.json()
  if (!response.ok && !result.login) throw new Error(result.error||'暫時無法載入資料')
  return result
}
async function mutate(path,payload,success) {
  if (busy) return
  busy=true
  const control = app.querySelector('.sync-button')
  if (control && path==='/api/sync') {
    control.disabled = true
    control.setAttribute('aria-busy','true')
    control.querySelector('span').textContent = '同步中…'
  }
  const focused = document.activeElement
  try {
    model = await api(path,payload)
    if (path==='/api/transaction-batch' && payload.action!=='undo') { batchMode=false; batchSelection.clear() }
    if (dialog.open) dialog.close()
    if (path==='/api/sync' && model.sources?.some(source=>source.error)) notify('同步遇到問題，請查看來源狀態')
    else if (path==='/api/retry' && model.sources?.some(source=>source.failures.some(item=>item.id===payload.id))) notify('這封通知仍無法解析')
    else if (path==='/api/retry/commit' && model.retry) notify('已修復 '+model.retry.fixed+' 封，'+model.retry.remaining+' 封仍需處理')
    else if (model.importResult) notify(model.importResult.added!==undefined?'已匯入 '+model.importResult.added+' 筆交易':'已撤銷 '+model.importResult.removed+' 筆交易')
    else if (model.restore) notify('已加入 '+model.restore.added+' 筆，保留 '+model.restore.retained+' 筆既有紀錄')
    else notify(success)
  } catch (error) { notify(error.message) }
  finally {
    busy=false
    render()
    if (control && focused===control) app.querySelector('.sync-button')?.focus()
    refreshPlanning()
  }
}
function shiftMonth(increment) {
  const [y,m] = month.split('-').map(Number)
  const date = new Date(Date.UTC(y,m-1+increment,1))
  const next = date.toISOString().slice(0,7)
  if (next<=current()) { month=next; batchSelection.clear(); render(); app.querySelector('[data-action="'+(increment<0?'prev':'next')+'"]')?.focus() }
}
document.addEventListener('click',event=>{
  const target = event.target.closest('[data-action]')
  if (!target) return
  const { action,id } = target.dataset
  if (action==='close') { dialog.close(); return }
  if (action==='sync') mutate('/api/sync',{},'同步完成')
  if (action==='prev') shiftMonth(-1)
  if (action==='next') shiftMonth(1)
  if (action==='filter') { filter=id; batchSelection.clear(); render(); app.querySelector('[data-action="filter"][data-id="'+id+'"]')?.focus() }
  if (action==='transaction') showTransaction(id)
  if (action==='transaction-history') showTransactionHistory(id)
  if (action==='edit-split' || action==='edit-advance') detailEditor(id,action==='edit-split'?'split':'advance')
  if (action==='add-part') {
    const form=target.closest('form')
    const list=form.querySelector('.part-list')
    if (list.children.length>=12) { notify('每筆最多 12 行'); return }
    list.insertAdjacentHTML('beforeend',detailPartFields(form.dataset.form,{},form.dataset.currency,list.children.length))
    list.lastElementChild.querySelector('select, input:not([type="hidden"])')?.focus()
  }
  if (action==='remove-part') {
    const line=target.closest('[data-line]')
    const form=line.closest('form')
    const minimum=form.dataset.form==='split'?2:1
    if (line.parentElement.children.length<=minimum) { notify('至少需保留 '+minimum+' 行'); return }
    line.remove()
  }
  if (action==='delete-split') mutate('/api/transaction-split',{ id,action:'delete' },'已移除拆分')
  if (action==='delete-advance') mutate('/api/advance',{ id,action:'delete' },'已移除代墊')
  if (action==='show-advance') showAdvance(id)
  if (action==='link-repayment' || action==='manual-repayment') repaymentForm(id,action==='manual-repayment')
  if (action==='unlink-repayment') mutate('/api/repayment',{ id,action:'delete' },'已解除還款配對')
  if (action==='new-account-rule' || action==='edit-account-rule') accountRuleForm(id)
  if (action==='delete-account-rule') mutate('/api/account-rule',{ id,action:'delete' },'已移除歸戶規則')
  if (action==='new-project' || action==='edit-project') projectForm(id)
  if (action==='show-project') showProject(id)
  if (action==='delete-project') dialogContent('移除專案？','<p>交易及標籤會保留，這個專案的歸屬會清除。</p><div class="dialog-actions">'+actionButton('confirm-project-delete','確認移除',id,true)+'</div>')
  if (action==='confirm-project-delete') mutate('/api/project',{ id,action:'delete' },'已移除專案')
  if (action==='project-search') {
    advancedSearch={ project:id }
    search=''
    filter='all'
    location.hash='transactions'
  }
  if (action==='edit-labels') labelsForm(id)
  if (action==='edit-source-rules') sourceRuleForm(id)
  if (action==='test-source') sourcePreviewForm(id)
  if (action==='test-source-draft') {
    const form=target.closest('form')
    if (form.reportValidity()) sourcePreviewForm(id,{},settingsPayload(form))
  }
  if (action==='back-source-draft') sourceRuleForm(id,sampleState?.draft)
  if (action==='sample-mail') sourcePreviewForm(id,exampleMail(id),sampleState?.draft)
  if (action==='reset-source-rules') dialogContent('還原來源預設？','<p>下次同步將改用部署時的設定。已匯入的帳務會保留。</p><div class="dialog-actions">'+
    actionButton('confirm-source-reset','確認還原',id,true)+'</div>')
  if (action==='confirm-source-reset') mutate('/api/source-settings',{ id,action:'reset' },'已還原來源預設')
  if (action==='gmail-trial') openTrial()
  if (action==='new-trial') { trialRequest++; trialForm() }
  if (action==='source-coverage') showCoverage(id || current())
  if (action==='fill-scan-gap') fillScanGap(id)
  if (action==='auto-sync') mutate('/api/gmail-auto-sync',{ enabled:!model.autoSync },model.autoSync?'已暫停背景同步':'已啟用背景同步')
  if (action==='disconnect-gmail') dialogContent('解除 Gmail 連線？',
    '<p>撤銷帳單雷達的 Gmail 授權並停止背景同步。已保存的帳單和交易仍可查閱。</p><div class="dialog-actions">'+
    actionButton('confirm-disconnect-gmail','確認解除連線','',true)+'</div>')
  if (action==='confirm-disconnect-gmail') mutate('/api/gmail-disconnect',{ confirm:true },'已解除 Gmail 連線')
  if (action==='sync-details') showSyncDetails(id)
  if (action==='sync-replay') replayForm()
  if (action==='bill') showBill(id)
  if (action==='reset-statement-review') mutate('/api/review',{ type:'statement',choice:'reset',id },'已清除手動核對決定')
  if (action==='statement-upload') statementUploadForm(id)
  if (action==='statement-pdf') statementPdfForm(id)
  if (action==='edit-pdf-rows') editStatementPdfRows()
  if (action==='confirm-statement-upload' && statementUploadPreview?.id===id) {
    mutate('/api/statement-csv/commit',statementUploadPreview,'已匯入帳單明細')
  }
  if (action==='remove-statement-upload') dialogContent('移除上傳明細？',
    '<p>移除後，只有這份明細提供的補登交易會從帳簿移除。</p><div class="dialog-actions">'+
    actionButton('bill','返回帳單',id)+actionButton('confirm-remove-statement-upload','確認移除',id,true)+'</div>')
  if (action==='confirm-remove-statement-upload') mutate('/api/statement-csv/remove',{ id,confirm:true },'已移除上傳明細')
  if (action==='new-transaction' || action==='edit-transaction') transactionForm(id)
  if (action==='reset-transaction') mutate('/api/transaction',{ id, action:'reset' },'已還原來源欄位')
  if (action==='delete-transaction') dialogContent('刪除這筆補登？','<p>這筆交易會從帳務與月度收支移除。</p><div class="dialog-actions">'+actionButton('edit-transaction','返回',id)+actionButton('confirm-delete','確認刪除',id,true)+'</div>')
  if (action==='confirm-delete') mutate('/api/transaction',{ id, action:'delete' },'已刪除補登')
  if (action==='bill-paid' || action==='bill-open' || action==='bill-auto') mutate('/api/bill-payment',{ id, action:action.slice(5) },'已更新繳款狀態')
  if (action==='new-subscription' || action==='edit-subscription') subscriptionForm(id)
  if (action==='track-suggestion') mutate('/api/subscription',{ suggestion:id },'已加入固定支出')
  if (action==='delete-subscription') mutate('/api/subscription',{ id, action:'delete' },'已停止追蹤')
  if (action==='restore') restoreForm()
  if (action==='backup-versions' || action==='create-backup') showBackups(action==='create-backup')
  if (action==='preview-version') previewRestore({ id },id.startsWith('daily-')?'每日備份 · '+id.slice(6):'手動備份')
  if (action==='refresh-restore' && restoreSelection) previewRestore(restoreSelection.selection,restoreSelection.label)
  if (action==='confirm-restore' && restoreSelection) mutate('/api/restore',{
    ...restoreSelection.selection,revision:restoreSelection.revision,confirm:true
  },'已合併還原備份')
  if (action==='advanced-search') advancedSearchForm()
  if (action==='clear-advanced') { advancedSearch=null; batchSelection.clear(); render() }
  if (action==='batch-toggle') { batchMode=!batchMode; batchSelection.clear(); render() }
  if (action==='batch-select-all') {
    batchSelection.clear()
    const entries=filterTransactions()
    for (const entry of entries.slice(0,100)) batchSelection.add(entry.id)
    for (const input of app.querySelectorAll('.batch-select')) input.checked=batchSelection.has(input.value)
    updateBatchControls()
    app.querySelector('[data-action="batch-select-all"]')?.focus()
    if (entries.length>100) notify('已選取前 100 筆交易')
  }
  if (action==='batch-category' || action==='batch-account') batchForm(action.slice(6))
  if (action==='batch-undo') dialogContent('撤銷批次操作？','<p>會還原本批次修改的欄位。若交易已有後續修改或重新配對，系統會保留目前的資料。</p><div class="dialog-actions">'+actionButton('confirm-batch-undo','確認撤銷',id,true)+'</div>')
  if (action==='confirm-batch-undo') mutate('/api/transaction-batch',{ id,action:'undo' },'已撤銷批次操作')
  if (action==='new-balance-check' || action==='edit-balance-check') balanceCheckForm(id)
  if (action==='show-balance-check') showBalanceCheck(id)
  if (action==='delete-balance-check') dialogContent('移除這筆餘額核對？','<p>會移除這筆實際餘額紀錄，帳簿交易和期初餘額會保留。</p><div class="dialog-actions">'+actionButton('confirm-balance-delete','確認移除',id,true)+'</div>')
  if (action==='confirm-balance-delete') mutate('/api/balance-check',{ id,action:'delete' },'已移除餘額核對')
  if (action==='annual-month') { month=id; location.hash='reports' }
  if (action==='import-csv') importForm()
  if (action==='map-csv') mappingForm(csvPreview?.mapping)
  if (action==='delete-csv-template') mutate('/api/csv-template',{ id,action:'delete' },'已移除欄位範本')
  if (action==='new-account' || action==='edit-account') accountForm(id)
  if (action==='delete-account') mutate('/api/account',{ id,action:'delete' },'已移除帳戶')
  if (action==='assign-account') assignAccountForm(id)
  if (action==='pair-transfer') pairTransferForm(id)
  if (action==='unpair-transfer') mutate('/api/account-pair',{ id,action:'delete' },'已解除轉帳配對')
  if (action==='more-unassigned') { accountListLimit+=12; render() }
  if (action==='reopen-month') mutate('/api/monthly-close',{ month,action:'reopen' },'已取消本月確認')
  if (action==='new-holding' || action==='edit-holding') holdingForm(id)
  if (action==='new-rate' || action==='edit-rate') rateForm(id)
  if (action==='view-net-worth') showNetWorth(id)
  if (action==='save-net-worth' && planningResult?.rows) mutate('/api/net-worth-snapshot',{
    day:planningResult.day,base:planningResult.base,revision:planningResult.revision
  },'已儲存淨值快照')
  if (['delete-holding','delete-rate','delete-net-worth','delete-schedule'].includes(action)) {
    const labels={ 'delete-holding':'手動資產或負債', 'delete-rate':'匯率紀錄', 'delete-net-worth':'淨值快照', 'delete-schedule':'週期排程' }
    dialogContent('移除'+labels[action]+'？','<p>移除後會更新畫面上的估算。既有交易與其他已儲存的快照會保留。</p>'+
      '<div class="dialog-actions">'+actionButton('confirm-'+action,'確認移除',id,true)+'</div>')
  }
  const removeRoutes={
    'confirm-delete-holding':'/api/holding','confirm-delete-rate':'/api/exchange-rate',
    'confirm-delete-net-worth':'/api/net-worth-snapshot','confirm-delete-schedule':'/api/cash-schedule'
  }
  if (Object.hasOwn(removeRoutes,action)) mutate(removeRoutes[action],{ id,action:'delete' },'已移除紀錄')
  if (action==='new-schedule' || action==='edit-schedule') scheduleForm(id)
  if (action==='link-schedule') scheduleLinkForm(id)
  if (action==='view-schedule-link') {
    const row=model.schedules.occurrences.find(item=>item.id===id)
    const entry=row && model.transactions.find(item=>item.id===row.linked)
    if (entry) dialogContent('已配對排程',kv([['排程日期',row.day],['實際交易',entry.title+' · '+entry.day],['實際金額',fullMoney(entry.amount,entry.currency)]])+
      '<div class="dialog-actions">'+actionButton('transaction','查看交易',entry.id)+actionButton('unlink-schedule','解除配對',id)+'</div>')
  }
  if (action==='unlink-schedule') mutate('/api/cash-schedule-link',{ id,action:'delete' },'已解除排程配對')
  if (action==='new-goal' || action==='edit-goal') goalForm(id)
  if (action==='delete-goal') dialogContent('移除儲蓄目標？','<p>儲蓄目標和手動記錄的進度將移除。</p><div class="dialog-actions">'+actionButton('confirm-goal-delete','確認移除',id,true)+'</div>')
  if (action==='confirm-goal-delete') mutate('/api/savings-goal',{ id,action:'delete' },'已移除儲蓄目標')
  if (action==='undo-import') dialogContent('撤銷整批匯入？','<p>會移除這一批仍存在的匯入紀錄。其他銀行通知、手動補登或匯入批次會保留。</p><div class="dialog-actions">'+actionButton('confirm-import-undo','確認撤銷',id,true)+'</div>')
  if (action==='confirm-import-undo') mutate('/api/import/undo',{ id },'已撤銷匯入')
  if (action==='new-installment' || action==='edit-installment') installmentForm(id)
  if (action==='plan-bill-row') installmentForm('',id)
  if (action==='delete-installment') dialogContent('移除此分期計畫？','<p>會更新分期預測，已記錄的交易與帳單會保留。</p><div class="dialog-actions">'+actionButton('confirm-installment-delete','確認移除',id,true)+'</div>')
  if (action==='confirm-installment-delete') mutate('/api/installment',{ id,action:'delete' },'已移除分期計畫')
  if (action==='enable-push' || action==='disable-push') changePush(action==='enable-push')
  if (action==='trend-select') {
    trendAnchor=target.dataset.end
    month=id
    render()
    app.querySelector('[data-action="trend-select"][aria-pressed="true"]')?.focus()
  }
  if (action==='edit-budget') budgetForm(id)
  if (action==='delete-budget') mutate('/api/budget',{ month,currency,category:id,action:'delete' },'已移除分類預算')
  if (action==='edit-rule' || action==='new-rule') ruleForm(id)
  if (action==='delete-rule') dialogContent('刪除這個分類規則？','<p>原先配對的交易將依其他適用規則或來源分類重新計算。</p><div class="dialog-actions">'+actionButton('edit-rule','返回',id)+actionButton('confirm-rule-delete','確認刪除',id,true)+'</div>')
  if (action==='confirm-rule-delete') mutate('/api/category-rule',{ id,action:'delete' },'已刪除分類規則')
  if (action==='review') showReview(Number(id))
  if (action==='retry') mutate('/api/retry',{ id },'已重新處理通知')
  if (action==='retry-source') localRetryForm(id)
  if (action==='commit-retry' && localRetryPreview) mutate('/api/retry/commit',localRetryPreview,'已重新處理通知')
  if (action==='logout') mutate('/api/logout',{},'已登出')
  if (action==='resolve') {
    const item=model.review[Number(target.dataset.index)]
    if (item) mutate('/api/review',{ id:item.entry.id, type:item.type, choice:target.dataset.choice, other:target.dataset.other },'已更新核對結果')
  }
})
document.addEventListener('submit',async event=>{
  const form=event.target
  if (!form.dataset.form) return
  event.preventDefault()
  if (busy) return
  const fields=new FormData(form)
  if (form.dataset.form==='retry-preview') await previewLocalRetry(form,fields.getAll('id'))
  if (form.dataset.form==='source-settings') mutate('/api/source-settings',settingsPayload(form),'已儲存來源設定')
  if (form.dataset.form==='source-preview') await runSourcePreview(form)
  if (form.dataset.form==='sync-replay') mutate('/api/sync-replay',Object.fromEntries(fields),'已開始整理指定區間')
  if (form.dataset.form==='advanced-search') {
    const next=Object.fromEntries(fields)
    if ((next.from && next.to && next.from>next.to) || (next.min && next.max && Number(next.min)>Number(next.max))) {
      notify('請確認起訖日期和金額範圍')
      return
    }
    advancedSearch=next
    batchSelection.clear()
    dialog.close()
    render('search')
  }
  const simpleMutations={
    account:['/api/account','已儲存帳戶'], 'assign-account':['/api/account-assignment','已更新交易歸屬'], goal:['/api/savings-goal','已儲存儲蓄目標'],
    holding:['/api/holding','已儲存估值'], 'exchange-rate':['/api/exchange-rate','已儲存匯率'],
    'cash-schedule':['/api/cash-schedule','已儲存排程'], 'cash-schedule-link':['/api/cash-schedule-link','已確認排程配對'],
    project:['/api/project','已儲存專案'], 'transaction-labels':['/api/transaction-labels','已儲存標籤與專案']
  }
  if (Object.hasOwn(simpleMutations,form.dataset.form)) {
    const [route,success]=simpleMutations[form.dataset.form]
    mutate(route,{ ...Object.fromEntries(fields),id:form.dataset.id },success)
  }
  if (form.dataset.form==='split' || form.dataset.form==='advance') {
    const amounts=fields.getAll('partAmount')
    const split=form.dataset.form==='split'
    const rows=split?fields.getAll('category').map((category,index)=>({ category,amount:amounts[index] })):
      fields.getAll('personName').map((name,index)=>({ name,id:fields.getAll('personId')[index],amount:amounts[index] }))
    mutate(split?'/api/transaction-split':'/api/advance',{ id:form.dataset.id,[split?'parts':'shares']:rows },split?'已儲存拆分':'已儲存代墊')
  }
  if (form.dataset.form==='repayment') mutate('/api/repayment',{
    ...Object.fromEntries(fields), mode:form.dataset.mode,original:form.dataset.original,person:form.dataset.person
  },'已記錄代墊還款')
  if (form.dataset.form==='account-rule') mutate('/api/account-rule',{
    ...Object.fromEntries(fields), id:form.dataset.id,enabled:fields.has('enabled')
  },'已儲存歸戶規則')
  if (form.dataset.form==='transaction-batch') mutate('/api/transaction-batch',{ ...Object.fromEntries(fields),operation:form.dataset.operation,ids:[...batchSelection] },'已批次更新交易')
  if (form.dataset.form==='balance-check') mutate('/api/balance-check',{ ...Object.fromEntries(fields),id:form.dataset.id },'已儲存餘額核對')
  if (form.dataset.form==='pair-transfer') mutate('/api/account-pair',{ out:form.dataset.id,into:fields.get('into') },'已配對轉帳')
  if (form.dataset.form==='monthly-close') mutate('/api/monthly-close',{ month,digest:model.monthlyCloses[month]?.digest||'',notes:fields.get('notes') },'已記錄本月結帳')
  if (form.dataset.form==='import-file') await previewImport(fields.get('csv'),form)
  if (form.dataset.form==='statement-upload') await previewStatementUpload(form,fields.get('csv'))
  if (form.dataset.form==='statement-pdf') await extractStatementPdfForm(form,fields.get('pdf'),fields.has('forceOcr'))
  if (form.dataset.form==='pdf-rows' && statementPdfDraft?.id===form.dataset.id) {
    const csv=fields.get('csv')
    statementPdfDraft.csv=csv
    try { await showStatementUploadPreview(form,{ id:form.dataset.id,csv,origin:'pdf' },statementPdfDraft.name) }
    catch (error) { if (form.isConnected) notify(error.message) }
  }
  if (form.dataset.form==='import-mapping') await previewMapping(fields,form)
  if (form.dataset.form==='import-confirm' && csvPreview) {
    const lines=fields.getAll('line').map(Number)
    if (!lines.length) { notify('請選取要匯入的資料列'); return }
    mutate('/api/import/commit',{ csv:csvPreview.csv,name:csvPreview.name,version:csvPreview.version,attempt:csvPreview.attempt,mapping:csvPreview.mapping,templateId:csvPreview.templateId,lines },'已匯入資料')
  }
  if (form.dataset.form==='installment') {
    mutate('/api/installment',{ ...Object.fromEntries(fields),id:form.dataset.id },'已儲存分期計畫')
  }
  if (form.dataset.form==='transaction') {
    mutate('/api/transaction',{ ...Object.fromEntries(fields), id:form.dataset.id },'已儲存交易')
  }
  if (form.dataset.form==='subscription') {
    mutate('/api/subscription',{ ...Object.fromEntries(fields), id:form.dataset.id },'已儲存固定支出')
  }
  if (form.dataset.form==='budget') {
    mutate('/api/budget',{ ...Object.fromEntries(fields), month,currency,category:form.dataset.id },'已儲存分類預算')
  }
  if (form.dataset.form==='rule') {
    mutate('/api/category-rule',{ ...Object.fromEntries(fields), enabled:fields.has('enabled'), id:form.dataset.id },'已儲存分類規則')
  }
  if (form.dataset.form==='coverage-month') showCoverage(fields.get('month'))
  if (form.dataset.form==='gmail-trial') {
    const source=fields.get('source')
    const submit=form.querySelector('button[type="submit"]')
    submit.disabled=true
    try {
      await refreshTrial({ source:source==='all'?'':source,from:fields.get('from'),to:fields.get('to') })
    } catch (error) { notify(error.message) }
    finally { submit.disabled=false }
  }
  if (form.dataset.form==='confirm-trial') mutate('/api/gmail-trial/confirm',{
    id:form.dataset.id,confirm:true,autoSync:fields.has('autoSync')
  },'已確認試跑並匯入通知')
  if (form.dataset.form==='restore') {
    const file=fields.get('backup')
    try {
      if (!file?.size || file.size>31*1024*1024) throw new Error('請選擇小於 31 MB 的 JSON 備份')
      const backup=JSON.parse(await file.text())
      if (!form.isConnected || !dialog.open) return
      previewRestore({ backup },file.name)
    } catch (error) { notify(error instanceof SyntaxError?'備份檔案的 JSON 格式無效':error.message) }
  }
})
document.addEventListener('change',event=>{
  if (event.target.id==='wealth-day' && event.target.value) { wealthDay=event.target.value; refreshPlanning() }
  if (event.target.id==='planning-base') { planningBase=event.target.value; refreshPlanning() }
  if (event.target.id==='fx-year') { fxYear=event.target.value; refreshPlanning() }
  if (event.target.classList.contains('batch-select')) {
    const { value,checked }=event.target
    if (checked && batchSelection.size>=100) { event.target.checked=false; notify('每批最多選取 100 筆'); return }
    if (checked) batchSelection.add(value)
    else batchSelection.delete(value)
    updateBatchControls()
  }
  if (event.target.id==='balance-account') balanceCheckForm('',event.target.value)
  if (event.target.id==='annual-year') { annualYear=event.target.value; render('annual-year') }
  if (event.target.id==='annual-currency') { currency=event.target.value; render('annual-currency') }
  if (event.target.id==='csv-template') {
    const template=model.csvTemplates.find(item=>item.id===event.target.value)
    mappingForm(template?.mapping,template?.id)
  }
  if (event.target.name==='mode' && event.target.closest('[data-form="import-mapping"]')) {
    const mode=event.target.value
    for (const element of dialog.querySelectorAll('[data-map-field]')) {
      const key=element.dataset.mapField
      element.hidden=(['debit','credit'].includes(key) && mode!=='split') ||
        (key==='amount' && mode==='split') || (key==='kind' && mode!=='kind')
    }
  }
  if (event.target.id==='month') {
    const value=event.target.value
    if (/^\d{4}-\d{2}$/.test(value) && value<=current()) month=value
    batchSelection.clear()
    render('month')
  }
  if (event.target.id==='currency') { currency=event.target.value; batchSelection.clear(); render('currency') }
})
document.addEventListener('input',event=>{
  if (event.target.id!=='search') return
  search=event.target.value
  batchSelection.clear()
  const template=document.createElement('template')
  template.innerHTML=transactionPage()
  for (const selector of ['#transaction-results','#result-count','#search-totals','#batch-controls']) document.querySelector(selector).replaceWith(template.content.querySelector(selector))
})
window.addEventListener('hashchange',()=>{
  if (dialog.open) dialog.close()
  batchMode=false
  batchSelection.clear()
  render()
  window.scrollTo(0,0)
  if (page()==='alerts') refreshDevice().catch(()=>{})
  refreshPlanning()
  refreshSyncHistory()
})
async function load() {
  try {
    const next=await api()
    if (busy) return
    model=next
    if (!model.login) month ||= current()
    render()
    if (page()==='alerts') refreshDevice().catch(()=>{})
    refreshPlanning()
  } catch (error) {
    app.innerHTML='<main class="signin">'+brand()+'<h1>無法載入資料</h1><p>'+esc(error.message)+'</p><a class="button" href="/">重新載入</a></main>'
  }
}
window.addEventListener('pageshow',event=>{ if (event.persisted) load() })
document.addEventListener('visibilitychange',()=>{ if (!document.hidden && !dialog.open && !busy && document.activeElement?.id!=='search') load() })
load()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{})
setInterval(refreshAlerts,60_000)
setInterval(()=>{ if (model?.syncRuns?.some(item=>item.status==='running')) refreshSyncHistory() },1500)
