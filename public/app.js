const icons = {
  radar:'<path d="M12 2a10 10 0 1 0 10 10M12 6a6 6 0 1 0 6 6m-6 0 8-8"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="20" cy="4" r="1.5" fill="currentColor" stroke="none"/>',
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
let model, month, currency = 'TWD', filter = 'all', search = '', busy = false, toastTimeout, focusReturn
const page = () => nav.find(([id]) => location.hash === '#' + id)?.[0] || 'overview'
const current = () => model.today.slice(0,7)
const sourceName = id => id==='manual'?'手動補登':model.sources.find(source => source.id === id)?.name || id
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
  const [,title] = nav.find(([id]) => id===active)
  const description = { overview:'掌握每月收支、帳單與同步狀態。', transactions:'查詢交易明細與來源通知。', bills:'查看繳款進度、到期提醒與帳單對帳明細。', recurring:'追蹤訂閱、固定扣款和最近一次金額變動。', reports:'查看各分類預算與近六個月收支。', sources:'查看信箱連線、涵蓋範圍與待核對項目。' }[active]
  return '<header class="page-header"><div><div class="eyebrow"><span></span><span class="desktop-eyebrow">個人財務</span><span class="mobile-eyebrow">帳單雷達</span></div><h1>'+title+'</h1><p>'+description+'</p></div><div class="header-actions">'+
    (['overview','transactions','reports'].includes(active) ? monthControls() : '')+
    (active==='transactions'?actionButton('new-transaction','補登交易','',true):active==='recurring'?actionButton('new-subscription','新增固定支出','',true):'')+
    '<button type="button" class="button sync-button" data-action="sync" '+(busy?'disabled aria-busy="true"':'')+'>'+icon('refresh',17)+'<span>'+(busy?'同步中…':'立即同步')+'</span></button></div></header>'
}
function monthControls() {
  const currencies = page()==='reports' ? model.currencies :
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
  const details = entry.kind==='expense'||entry.kind==='refund' ? entry.category : kinds[entry.kind]
  const glyph = ['expense','refund'].includes(entry.kind)?cat[2]:entry.kind==='income'?'income':entry.kind==='transfer'?'transactions':'warning'
  const tone = entry.kind==='income'?'mint':entry.kind==='transfer'?'slate':entry.kind==='unclassified'?'peach':cat[3]
  const positive = ['income','refund'].includes(entry.kind)
  return '<button type="button" class="transaction-row" data-action="transaction" data-id="'+esc(entry.id)+'"><span class="transaction-icon '+tone+'">'+icon(glyph,20)+'</span><span class="transaction-info"><strong>'+esc(entry.title)+'</strong><small>'+details+' <i></i> '+esc(sourceName(entry.source))+(entry.flagged?' <em class="row-flag">待核對</em>':entry.correction?' <em class="row-edit">已更正</em>':'')+'</small></span><span class="transaction-date">'+prettyDay(entry.day)+'</span><strong class="transaction-value '+(positive?'value-positive':'')+'">'+
    (positive?'+':entry.kind==='expense'?'−':'')+fullMoney(entry.amount,entry.currency)+'</strong>'+icon('right',16)+'</button>'
}
function recent() {
  const entries = monthRows().slice(0,5)
  return '<section class="panel recent"><div class="panel-head"><div><h2>最近交易</h2><p>依交易日期排序</p></div>'+link('transactions','全部交易')+'</div>'+
    (entries.length?'<div class="transaction-list">'+entries.map(transactionRow).join('')+'</div>':blank('transactions','目前沒有交易','收到交易通知後會自動更新。'))+'</section>'
}
function sourceRow(source,full=false) {
  const review = model.review.filter(item=>[item.entry,...item.options].some(entry=>entry.source===source.id)).length
  return '<div class="source-row"><span class="source-icon '+(source.type==='wallet'?'wallet-source':'bank-source')+'">'+esc(source.initial||source.name.slice(0,1))+'</span><div class="source-info"><strong>'+esc(source.name)+'</strong><small>'+esc(source.coverage || (source.type==='bank'?'信用卡與入帳通知':'電子支付通知'))+'</small></div><span class="source-status '+(source.error||source.failures.length?'error':'')+'"><i></i>'+(source.error?'連線異常':source.failures.length?'解析異常':source.lastSync?'同步正常':'尚未同步')+'</span></div>'+
    (full?'<div class="source-meta">'+icon('clock',16)+' 最後成功同步　'+syncDate(source.lastSync)+(review?' <span>'+review+' 筆待核對</span>':'')+'</div>':'')
}
function statuses() {
  const last = model.sources.map(source=>source.lastSync).filter(Boolean).sort().at(-1)
  const issues = problemCount()
  return '<section class="panel sources"><div class="panel-head"><div><h2>來源與同步</h2><p>財務通知涵蓋範圍</p></div>'+link('sources','管理來源')+'</div><div class="source-list">'+
    model.sources.map(source=>sourceRow(source)).join('')+'</div><div class="sync-note">'+icon('clock',16)+'<span>'+(last?'最近同步 '+syncDate(last):'尚未同步')+'</span><span>每 10 分鐘自動同步</span></div>'+
    (issues?'<a class="review-banner" href="#sources">'+icon('warning',17)+'<span>'+issues+' 個項目需要處理</span>'+icon('right',16)+'</a>':'')+'</section>'
}
function overview() {
  const summary = monthSummary()
  return hero(summary)+'<div class="content-grid">'+spending(summary)+upcoming()+recent()+statuses()+'</div>'
}
function transactionPage() {
  const entries = monthRows().filter(entry=>(filter==='all'||entry.kind===filter) && (!search || [entry.title,entry.category,sourceName(entry.source),entry.reference || ''].some(value=>value.toLowerCase().includes(search.toLowerCase()))))
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>'+prettyMonth(month)+'交易</h2><p id="result-count">'+entries.length+' 筆紀錄</p></div><div class="section-actions"><label class="search">'+icon('search',18)+'<input id="search" type="search" placeholder="搜尋店家或來源" aria-label="搜尋交易" value="'+esc(search)+'"></label><a class="button" href="/api/export.csv?month='+month+'&amp;currency='+currency+'" download>匯出本月 CSV</a></div></div><div class="filters" aria-label="交易類型">'+[['all','全部'],...Object.entries(kinds)].map(([id,label])=>'<button data-action="filter" data-id="'+id+'" aria-pressed="'+(filter===id)+'">'+label+'</button>').join('')+'</div>'+
    '<div class="transaction-list" id="transaction-results">'+(entries.length?entries.map(transactionRow).join(''):blank('search','沒有符合的交易','試著調整月份、類型或搜尋條件。'))+'</div></section>'
}
function billsPage() {
  return '<section class="panel main-panel"><div class="panel-head"><div><h2>帳單紀錄</h2><p>應繳金額與繳款截止日</p></div><span class="minor-icon">'+icon('credit',20)+'</span></div>'+
    (model.bills.length?'<div class="bill-table">'+model.bills.map(bill=>'<button class="bill-row" data-action="bill" data-id="'+esc(bill.mail)+'"><span class="bill-card-icon">'+icon('credit',22)+'</span><span><strong>'+esc(cardName(bill))+' •••• '+esc(bill.card)+'</strong><small>'+prettyMonth(bill.period)+'期 · '+(bill.coverage==='details'?'包含交易明細':'僅涵蓋帳單總額')+' · <em class="bill-status payment-'+bill.paymentStatus.state+'">'+paymentLabel(bill)+'</em></small></span><span class="bill-row-date">'+bill.due+'</span><strong>'+fullMoney(bill.amount,bill.currency)+'</strong>'+icon('right',17)+'</button>').join('')+'</div>':blank('bill','尚無帳單','收到符合來源設定的電子帳單後會在這裡顯示。'))+'</section>'
}
function sourcesPage() {
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>同步來源</h2><p>'+(model.demo?'示範資料 · Gmail 尚未連線':'Gmail 已連線 · 每 10 分鐘自動同步')+'</p></div><span class="minor-icon">'+icon('inbox',19)+'</span></div>'+
    model.sources.map(source=>'<article class="source-detail">'+sourceRow(source,true)+
      (source.error?'<p class="issue-message">'+icon('warning',16)+esc(source.error)+'</p>':'')+
      source.failures.map(entry=>'<div class="issue-message">'+icon('warning',16)+'<span>'+esc(entry.subject)+' · '+esc(entry.error)+'</span><button class="button" data-action="retry" data-id="'+esc(entry.id)+'">重新處理</button></div>').join('')+
      (source.type==='wallet'?'<p class="coverage-note">錢包餘額付款須有電子支付的個別通知才會列入。</p>':'')+'</article>').join('')+
    (!model.demo?'<button class="button logout" data-action="logout">登出工作區</button>':'')+'</section><section class="panel main-panel"><div class="panel-head"><div><h2>待核對</h2><p>'+model.review.length+' 筆需要確認</p></div><span class="minor-icon">'+icon('warning',19)+'</span></div>'+
    (model.review.length?model.review.map((item,index)=>'<button class="review-row" data-action="review" data-id="'+index+'"><span class="transaction-icon peach">'+icon('warning',18)+'</span><span><strong>'+esc(item.entry.title)+'</strong><small>'+esc(sourceName(item.entry.source))+' · '+({ classification:'入帳用途待分類', duplicate:'可能重複的通知', statement:'帳單明細待比對' })[item.type]+'</small></span><strong>'+fullMoney(item.entry.amount,item.entry.currency)+'</strong>'+icon('right',16)+'</button>').join(''):blank('check','所有交易均已核對','需要確認的交易會在這裡顯示。'))+'</section>'+
    '<section class="panel main-panel data-panel"><div class="panel-head"><div><h2>匯出與備份</h2><p>匯出交易，或合併還原相同來源設定的帳務備份。</p></div><span class="minor-icon">'+icon('shield',19)+'</span></div>'+
    '<div class="section-actions"><a class="button" href="/api/export.csv" download>匯出全部交易 CSV</a><a class="button" href="/api/backup" download>下載 JSON 備份</a>'+actionButton('restore','還原備份')+'</div></section></div>'
}
function render(focus = '') {
  if (model?.login) {
    const auth = new URLSearchParams(location.search).get('auth')
    app.innerHTML = '<main class="signin">'+brand()+'<h1>登入帳單雷達</h1><p>使用工作區擁有者的 Google 帳號登入並授權讀取財務通知。</p>'+(auth?'<p class="issue-message">'+(auth==='owner'?'請使用設定的擁有者帳號。':'授權未完成，請重新登入。')+'</p>':'')+'<a class="button primary" href="/auth/google">'+icon('inbox',19)+'使用 Google 登入</a></main>'
    return
  }
  if (!model) return
  const main = { overview, transactions:transactionPage, bills:billsPage, recurring:recurringPage, reports:reportsPage, sources:sourcesPage }[page()]()
  app.innerHTML = navigation()+'<main id="main" class="workspace">'+header()+main+'</main>'
  if (focus) document.getElementById(focus)?.focus()
}
function dialogContent(title,content) {
  if (!dialog.open) focusReturn = document.activeElement
  dialog.setAttribute('aria-labelledby','dialog-title')
  dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">'+esc(title)+'</h2><button class="icon-button" aria-label="關閉" data-action="close">'+icon('close',21)+'</button></div>'+content
  if (!dialog.open) dialog.showModal()
}
dialog.addEventListener('close',()=>focusReturn?.isConnected && focusReturn.focus())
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
  return '<div class="report-grid">'+budgetsPanel()+trendPanel()+rulesPanel()+'</div>'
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
  return '<div class="sources-page"><section class="panel main-panel"><div class="panel-head"><div><h2>追蹤中</h2><p>'+model.subscriptions.length+' 項固定支出</p></div><span class="minor-icon">'+icon('calendar',19)+'</span></div>'+
    (subscriptions||blank('clock','尚未追蹤固定支出','可新增固定支出，或從扣款建議加入。'))+'</section>'+
    '<section class="panel main-panel"><div class="panel-head"><div><h2>扣款建議</h2><p>依連續月份的扣款日期與店家整理。</p></div><span class="minor-icon">'+icon('radar',19)+'</span></div>'+
    (candidates||blank('check','目前沒有新的建議','累積連續月份的交易後會更新。'))+'</section></div>'
}

function showTransaction(id) {
  const entry = model.transactions.find(row=>row.id===id)
  if (!entry) return
  const original = model.transactions.find(row=>row.id===entry.originalId)
  const manual = entry.source==='manual'
  const previous = entry.correction && Object.entries(entry.correction).map(([key,value])=>{
    const labels={ amount:'原始金額',title:'原始說明',day:'原始交易日',category:'原始分類',kind:'原始類型',card:'原始卡片末四碼',currency:'原始幣別' }
    return [labels[key],key==='amount'?fullMoney(value,entry.correction.currency || entry.currency):key==='kind'?kinds[value]:value||'無']
  })
  dialogContent(entry.title,kv([
    ['金額',fullMoney(entry.amount,entry.currency)],['交易日期',entry.day],['類型',kinds[entry.kind]],
    ...(['expense','refund'].includes(entry.kind)?[['分類',entry.category]]:[]),
    ...(entry.card?[['卡片末四碼',entry.card]]:[]),...(entry.reference?[['參考號',entry.reference]]:[]),
    ...(original?[['原交易',original.title+' · '+original.day]]:[]),
    ...(entry.categoryRule && !Object.hasOwn(entry.correction || {},'category')?[['分類來源','自訂規則 · '+(model.categoryRules.find(item=>item.id===entry.categoryRule.id)?.keyword || '')]]:[]),
    ...(previous || [])
  ])+'<h3>來源證據</h3><ul class="evidence">'+entry.evidence.map(item=>'<li>'+icon(item.statement?'bill':item.source==='manual'?'transactions':'inbox',17)+'<div><strong>'+esc(sourceName(item.source))+(item.source==='manual'?'':' · '+(item.statement?'電子帳單':'交易通知'))+'</strong><small>'+esc(item.id)+'</small></div></li>').join('')+'</ul>'+
  '<div class="dialog-actions">'+(entry.flagged || entry.kind==='unclassified'?'<a class="button" href="#sources" data-action="close">前往核對</a>':'')+
  (entry.correction?actionButton('reset-transaction','還原來源欄位',entry.id):'')+
  actionButton('edit-transaction',manual?'編輯交易':'更正交易',entry.id,true)+'</div>')
}
function transactionForm(id='') {
  const entry=model.transactions.find(row=>row.id===id)
  if (id && !entry) return
  const code=entry?.currency || currency
  const editableKinds=Object.entries(kinds).filter(([kind])=>kind!=='unclassified' || entry?.kind===kind || entry?.correction?.kind===kind)
  const defaultDay = month===current()?model.today:month+'-01'
  dialogContent(entry?(entry.source==='manual'?'編輯交易':'更正交易'):'補登交易',
    (entry && entry.source!=='manual'?'<p>更正會更新收支與報表，原始來源證據會保留。</p>':'')+
    '<form class="editor" data-form="transaction" data-id="'+esc(id)+'"><div class="editor-grid">'+
    formInput('title','交易說明',entry?.title||'','maxlength="120" required')+
    formInput('day','交易日期',entry?.day||defaultDay,'type="date" required max="'+model.today+'"')+
    formInput('amount','金額',fieldMoney(entry?.amount,code),'inputmode="decimal" required maxlength="24"')+
    selection('currency','幣別',model.currencies.map(item=>[item,item]),code)+
    selection('kind','交易類型',editableKinds,entry?.kind||'expense')+
    selection('category','支出分類',model.categories.map(item=>[item,item]),entry?.category||'其他支出')+
    formInput('card','卡片末四碼（選填）',entry?.card||'','inputmode="numeric" pattern="[0-9]{4}" maxlength="4"')+
    '</div><div class="dialog-actions">'+(entry?.source==='manual'?actionButton('delete-transaction','刪除補登',id):'')+submitLabel('儲存交易')+'</div></form>')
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
  const labels={ matched:'已配對', backfilled:'已補登', review:'待核對' }
  const line = (row,target,state) => '<'+(target?'button type="button" class="statement-row" '+target:'div class="statement-row"')+
    '><span><strong>'+esc(row.title)+'</strong><small>'+row.day+(row.type?' · '+esc(row.type):row.kind==='refund'?' · 退款':'')+'</small></span><strong>'+
    fullMoney(row.kind==='refund'?-row.amount:row.amount,bill.currency)+'</strong><em class="bill-status '+(state==='待核對'?'payment-soon':'')+'">'+state+'</em></'+(target?'button':'div')+'>'
  return '<h3>帳單對帳</h3>'+kv([['明細淨額',fullMoney(detail.net,bill.currency)],['應繳與明細差額',fullMoney(detail.difference,bill.currency)],
    ...(bill.start?[['結帳涵蓋',bill.start+' 至 '+bill.end]]:[])])+
    (detail.difference?'<p>差額可能來自前期餘額、已繳款或未列出的調整。</p>':'')+
    '<div class="statement-table">'+detail.rows.map(row=>{
      const index=model.review.findIndex(item=>item.type==='statement' && item.entry.id===row.id)
      const target=row.transactionId?'data-action="transaction" data-id="'+esc(row.transactionId)+'"':index>=0?'data-action="review" data-id="'+index+'"':''
      return line(row,target,labels[row.status])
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
    ['來源',sourceName(bill.source)],['郵件 ID',bill.mail]]
  const reminder=['soon','pending'].includes(state)?'<a class="button" href="/api/reminder.ics?bill='+encodeURIComponent(bill.key)+'" download>'+icon('calendar',16)+'下載日曆提醒</a>':''
  dialogContent(cardName(bill),kv(rows)+
    (noticeCandidates>1?'<p class="issue-message">有多封可能的繳款通知，請確認實際繳款狀態。</p>':'')+
    '<div class="dialog-actions">'+reminder+
      (isPaid?actionButton(manual?'bill-auto':'bill-open',manual?'取消手動標記':'標記待繳',bill.key):
      state==='no-due'?'':actionButton('bill-paid','標記已繳',bill.key,true))+
      (bill.paymentStatus.overridden?actionButton('bill-auto','恢復依通知判斷',bill.key):'')+'</div>'+
    (reminder?'<p class="coverage-note">支援的裝置行事曆匯入後，可在截止前 3 天及 1 天提醒。</p>':'')+reconciliation(bill))
}
function restoreForm() {
  dialogContent('合併還原備份','<p>匯入相同模式及來源 ID 匯出的帳務備份。若已有相同識別碼的紀錄，會保留工作區內的版本。備份包含原始財務通知內容。</p>'+
    '<form class="editor" data-form="restore"><label><span>選擇 JSON 備份</span><input type="file" name="backup" accept="application/json,.json" required></label>'+
    '<label class="editor-check"><input type="checkbox" name="confirm" required><span>確認合併還原</span></label><div class="dialog-actions">'+submitLabel('合併還原')+'</div></form>')
}
function showReview(index) {
  const item = model.review[index]
  if (!item) return
  const choice = (value,label,other='',primary=false) => '<button class="button '+(primary?'primary':'')+'" data-action="resolve" data-index="'+index+'" data-choice="'+value+'" data-other="'+esc(other)+'">'+label+'</button>'
  const options = item.type==='classification'
    ? '<p>確認這筆入帳的用途。選擇後會重新計算交易月份的收支。</p><div class="dialog-actions">'+choice('transfer','列為轉帳')+choice('income','列為收入','',true)+'</div>'
    : item.type==='statement'
    ? '<p>帳單明細和下列通知可能指向同一筆交易。確認明細是否需另行補登。</p>'+item.options.map(option=>kv([['可能相同',option.title+' · '+sourceName(option.source)],['日期',option.day],['通知 ID',option.mail]])+'<div class="dialog-actions">'+choice(option.id,'連結這筆交易')+'</div>').join('')+'<div class="dialog-actions">'+choice('add','補登交易','',true)+'</div>'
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
    if (dialog.open) dialog.close()
    if (path==='/api/sync' && model.sources?.some(source=>source.error)) notify('同步遇到問題，請查看來源狀態')
    else if (path==='/api/retry' && model.sources?.some(source=>source.failures.some(item=>item.id===payload.id))) notify('這封通知仍無法解析')
    else if (model.restore) notify('已加入 '+model.restore.added+' 筆，保留 '+model.restore.retained+' 筆既有紀錄')
    else notify(success)
  } catch (error) { notify(error.message) }
  finally {
    busy=false
    render()
    if (control && focused===control) app.querySelector('.sync-button')?.focus()
  }
}
function shiftMonth(increment) {
  const [y,m] = month.split('-').map(Number)
  const date = new Date(Date.UTC(y,m-1+increment,1))
  const next = date.toISOString().slice(0,7)
  if (next<=current()) { month=next; render(); app.querySelector('[data-action="'+(increment<0?'prev':'next')+'"]')?.focus() }
}
document.addEventListener('click',event=>{
  const target = event.target.closest('[data-action]')
  if (!target) return
  const { action,id } = target.dataset
  if (action==='close') { dialog.close(); return }
  if (action==='sync') mutate('/api/sync',{},'同步完成')
  if (action==='prev') shiftMonth(-1)
  if (action==='next') shiftMonth(1)
  if (action==='filter') { filter=id; render(); app.querySelector('[data-action="filter"][data-id="'+id+'"]')?.focus() }
  if (action==='transaction') showTransaction(id)
  if (action==='bill') showBill(id)
  if (action==='new-transaction' || action==='edit-transaction') transactionForm(id)
  if (action==='reset-transaction') mutate('/api/transaction',{ id, action:'reset' },'已還原來源欄位')
  if (action==='delete-transaction') dialogContent('刪除這筆補登？','<p>這筆交易會從帳務與月度收支移除。</p><div class="dialog-actions">'+actionButton('edit-transaction','返回',id)+actionButton('confirm-delete','確認刪除',id,true)+'</div>')
  if (action==='confirm-delete') mutate('/api/transaction',{ id, action:'delete' },'已刪除補登')
  if (action==='bill-paid' || action==='bill-open' || action==='bill-auto') mutate('/api/bill-payment',{ id, action:action.slice(5) },'已更新繳款狀態')
  if (action==='new-subscription' || action==='edit-subscription') subscriptionForm(id)
  if (action==='track-suggestion') mutate('/api/subscription',{ suggestion:id },'已加入固定支出')
  if (action==='delete-subscription') mutate('/api/subscription',{ id, action:'delete' },'已停止追蹤')
  if (action==='restore') restoreForm()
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
  if (form.dataset.form==='restore') {
    const file=fields.get('backup')
    try {
      if (!file?.size || file.size>31*1024*1024) throw new Error('請選擇小於 31 MB 的 JSON 備份')
      const backup=JSON.parse(await file.text())
      if (!form.isConnected || !dialog.open) return
      mutate('/api/restore',{ backup, confirm:fields.has('confirm') },'已合併還原備份')
    } catch (error) { notify(error instanceof SyntaxError?'備份檔案的 JSON 格式無效':error.message) }
  }
})
document.addEventListener('change',event=>{
  if (event.target.id==='month') {
    const value=event.target.value
    if (/^\d{4}-\d{2}$/.test(value) && value<=current()) month=value
    render('month')
  }
  if (event.target.id==='currency') { currency=event.target.value; render('currency') }
})
document.addEventListener('input',event=>{
  if (event.target.id!=='search') return
  search=event.target.value
  const template=document.createElement('template')
  template.innerHTML=transactionPage()
  for (const selector of ['#transaction-results','#result-count']) document.querySelector(selector).replaceWith(template.content.querySelector(selector))
})
window.addEventListener('hashchange',()=>{ if (dialog.open) dialog.close(); render(); window.scrollTo(0,0) })
async function load() {
  try {
    const next=await api()
    if (busy) return
    model=next
    if (!model.login) month ||= current()
    render()
  } catch (error) {
    app.innerHTML='<main class="signin">'+brand()+'<h1>無法載入資料</h1><p>'+esc(error.message)+'</p><a class="button" href="/">重新載入</a></main>'
  }
}
window.addEventListener('pageshow',event=>{ if (event.persisted) load() })
document.addEventListener('visibilitychange',()=>{ if (!document.hidden && !dialog.open && !busy && document.activeElement?.id!=='search') load() })
load()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{})
