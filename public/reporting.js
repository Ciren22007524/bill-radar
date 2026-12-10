export function annualSummary(reports,year,currency) {
  const months=Array.from({length:12},(_,index)=>{
    const month=year+'-'+String(index+1).padStart(2,'0')
    return { month, ...(reports[month+'/'+currency] || { income:0,expense:0,balance:0,count:0,amounts:{} }) }
  })
  const totals={ income:0,expense:0,balance:0,count:0,amounts:{} }
  for (const month of months) {
    for (const field of ['income','expense','balance','count']) totals[field]+=month[field]
    for (const [category,amount] of Object.entries(month.amounts)) totals.amounts[category]=(totals.amounts[category] || 0)+amount
  }
  return { months,totals }
}
