import { localDate } from './ledger.js'

const dayMs=86_400_000
const midnight=day=>Date.parse(day+'T00:00:00+08:00')

export function addScan(coverage,source,revision,window) {
  const previous=coverage?.[source]
  const ranges=previous?.revision===revision?previous.ranges:[]
  const merged=[]
  for (const [from,until] of [...ranges,[window.from,window.until]].sort((a,b)=>a[0]-b[0])) {
    const last=merged.at(-1)
    if (last && from<=last[1]) last[1]=Math.max(last[1],until)
    else merged.push([from,until])
  }
  return { ...coverage,[source]:{ revision,ranges:merged.slice(-256) } }
}

export function scanCoverage(coverage,source,revision,month,today) {
  const start=midnight(month+'-01')
  const next=new Date(month+'-01T00:00:00Z')
  next.setUTCMonth(next.getUTCMonth()+1)
  const end=Math.min(midnight(next.toISOString().slice(0,10)),midnight(today))
  const scan=coverage?.[source]
  const ranges=scan?.revision===revision?scan.ranges:[]
  const days={ scanned:0,partial:0,unscanned:0 }
  const gaps=[]
  for (let day=start;day<end;day+=dayMs) {
    const until=day+dayMs
    if (ranges.some(([from,to])=>from<=day && to>=until)) {
      days.scanned++
      continue
    }
    if (ranges.some(([from,to])=>from<until && to>day)) days.partial++
    else days.unscanned++
    const date=localDate(new Date(day))
    const last=gaps.at(-1)
    if (last?.until===day) {
      last.to=date
      last.until=until
    } else gaps.push({ from:date,to:date,until })
  }
  return { days,gaps:gaps.map(({ from,to })=>({ from,to })),rulesChanged:Boolean(scan && scan.revision!==revision) }
}
