import { localDate, putMessage } from './ledger.js'

export const demoSources = [
  { id:'bank', name:'玉山銀行', initial:'玉', type:'bank', cardName:'玉山信用卡', coverage:'信用卡消費、銀行入帳與電子帳單',
    senders:['alerts@bank.example'],subjects:['消費','薪資','收入','入帳','退款','電子帳單','繳卡'] },
  { id:'wallet', name:'LINE Pay', initial:'LINE', type:'wallet', coverage:'綁卡付款與退款通知',
    senders:['alerts@wallet.example'],subjects:['付款','退款','儲值'] }
]

export function seedDemo(state, now = new Date()) {
  state.demoDay ||= localDate(now)
  const today = state.demoDay
  const current = today.slice(0,7)
  const first = new Date(current + '-01T12:00:00Z')
  const previous = new Date(first)
  previous.setUTCDate(0)
  const prior = localDate(previous).slice(0,7)
  const olderEnd = new Date(prior+'-01T12:00:00Z')
  olderEnd.setUTCDate(0)
  const older = localDate(olderEnd).slice(0,7)
  const day = n => current + '-' + String(Math.min(Number(today.slice(8)), n)).padStart(2,'0')
  const stamp = (date,hour='12:00') => date + 'T' + hour + ':00+08:00'
  function notice(id, source, type, title, amount, date, hour, category='', extra='') {
    putMessage(state, {
      id, source, subject:type + '通知', received:new Date(stamp(date,hour)).toISOString(),
      body:`類型：${type}\n店家：${title}\n金額：${amount}\n幣別：TWD\n日期：${date} ${hour}\n分類：${category}\n${extra}`
    })
  }
  const card = '卡片末四碼：4829'
  notice('demo-salary','bank','薪資','每月薪資',54800,day(3),'08:30')
  notice('demo-income','bank','外部收入','設計專案款',3600,day(8),'09:15')
  notice('demo-coffee','bank','消費','路易莎咖啡',145,day(10),'10:42','餐飲美食',card)
  notice('demo-cab','bank','消費','Uber',280,day(9),'18:20','交通出行',card + '\n參考號：BR104')
  notice('demo-cab-wallet','wallet','付款','Uber',280,day(9),'18:20','交通出行',card + '\n參考號：BR104')
  notice('demo-shop','bank','消費','無印良品',1290,day(9),'13:05','生活購物',card + '\n參考號：BR201')
  notice('demo-music','bank','消費','Spotify Premium',179,day(8),'10:11','娛樂訂閱',card)
  notice('demo-shop-refund','wallet','退款','無印良品',390,day(7),'17:15','生活購物',card)
  notice('demo-grocery','bank','消費','全聯福利中心',842,day(7),'15:00','生活購物',card)
  notice('demo-restaurant','bank','消費','小日子餐酒館',5245,day(6),'19:30','餐飲美食',card)
  notice('demo-rail','bank','消費','台灣高鐵',3660,day(6),'16:30','交通出行',card)
  notice('demo-house','bank','消費','居家用品',2680,day(5),'16:30','生活購物',card)
  notice('demo-dinner','bank','消費','家庭聚餐',3090,day(5),'12:00','餐飲美食',card)
  notice('demo-watch','bank','消費','影展套票',2400,day(4),'16:00','娛樂訂閱',card)
  notice('demo-utility','bank','消費','社區管理費',3000,day(4),'08:00','居家帳務',card)
  notice('demo-bike','bank','消費','自行車租借',2040,day(3),'18:00','交通出行',card)
  notice('demo-topup','wallet','儲值','錢包儲值',1000,day(3),'12:10')
  notice('demo-payment','bank','繳卡費','信用卡費',8900,day(2),'09:10','其他支出',card+'\n帳單期別：'+older)
  notice('demo-pending','bank','入帳','轉入款項',1800,day(2),'11:20')
  const last = localDate(previous)
  notice('demo-prior-salary','bank','薪資','每月薪資',54800,prior + '-03','08:30')
  notice('demo-prior-music','bank','消費','Spotify Premium',159,prior+'-08','10:11','娛樂訂閱',card)
  notice('demo-prior-coffee','bank','消費','路易莎咖啡',135,last,'10:00','餐飲美食',card)
  notice('demo-prior-shop','bank','消費','無印良品',1350,last,'15:00','生活購物',card + '\n參考號：BR099')
  notice('demo-refund','bank','退款','無印良品',270,day(2),'12:00','其他支出',card + '\n原交易參考號：BR099')
  const due = new Date(first)
  due.setUTCDate(18)
  const itemized = [
    '',
    '結帳起日：'+prior+'-01',
    '結帳迄日：'+last,
    '明細：',
    prior+'-08 | Spotify Premium | 159 | 娛樂訂閱',
    prior+'-18 | 家具訂單 | 15880 | 居家帳務 | F326 | 分期',
    prior+'-23 | 國外交易手續費 | 120 | 其他支出 | F330 | 手續費',
    last+' | 無印良品 | 1350 | 生活購物 | BR099'
  ].join('\n')
  for (const [id,period,date,amount,dueDate,details] of [
    ['demo-bill',prior,day(2),18420,localDate(due),itemized],
    ['demo-old-bill',prior,prior + '-01',8900,prior + '-18',''],
    ['demo-history',older,prior + '-02',8900,prior + '-25','']
  ]) {
    putMessage(state,{ id, source:'bank', subject:'電子帳單通知', received:new Date(stamp(date)).toISOString(),
      body:`類型：帳單\n帳單期別：${period}\n幣別：TWD\n${card}\n應繳金額：${amount}\n繳款截止日：${dueDate}${details}` })
  }
  for (const [offset,income,expense] of [[5,52800,21850],[4,54800,27600],[3,57300,23500],[2,54800,29100]]) {
    const past=new Date(first)
    past.setUTCMonth(past.getUTCMonth()-offset)
    const month=localDate(past).slice(0,7)
    notice('demo-trend-income-'+offset,'bank','薪資','示範薪資',income,month+'-03','08:30')
    notice('demo-trend-expense-'+offset,'bank','消費','示範生活開銷 '+month,expense,month+'-19','15:00','生活購物',card)
  }
  state.budgets ||= {
    [current+'/TWD/餐飲美食']:800000,
    [current+'/TWD/交通出行']:700000,
    [current+'/TWD/娛樂訂閱']:300000
  }
  state.demoRevision = 3
  for (const source of state.sources) source.lastSync = now.toISOString()
}
