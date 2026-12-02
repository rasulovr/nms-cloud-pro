import {reportMonths} from './profitability-source-completeness.mjs'
// A recurring Partner Fee is a monthly accrual, not a cash payment.
export function applyRecurringPartnerFees({rules,period,branchRows,dailyExpenseRows,throughMonth,closedPeriods=[]}){
 const issues=[]
 if(!Array.isArray(rules))throw Error('Некорректные правила Partner Fee')
 const known=new Set(branchRows.map(b=>String(b.id)))
 const closed=new Set(closedPeriods.map(s=>s.month+':'+String(s.branchId)))
 const monthKey=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s)
 const feeRow=r=>r.reviewedCategory==='partner_fee'||[r.expense_categories?.name,r.custom_category].some(n=>String(n??'').trim().toLowerCase().replace(/[\s_-]+/g,'')==='partnerfee')
 const covered=new Map()
 if(!monthKey(throughMonth))throw Error('Некорректный текущий месяц Partner Fee')
 const months=reportMonths(period.from,period.toExclusive).filter(month=>month<=throughMonth)
 const normalized=rules.map(r=>{
  if(!r||typeof r.branchId!=='string'||!r.branchId||!monthKey(r.fromMonth)|| (r.toMonthExclusive!=null&&(!monthKey(r.toMonthExclusive)||r.toMonthExclusive<=r.fromMonth)) || !Number.isSafeInteger(r.amountCents)||r.amountCents<=0)throw Error('Некорректное месячное правило Partner Fee')
  return r
 })
 for(const rule of normalized){
  if(!known.has(rule.branchId))throw Error('Неизвестный филиал в правилах Partner Fee')
  for(const month of months){
   if(month<rule.fromMonth||(rule.toMonthExclusive!=null&&month>=rule.toMonthExclusive))continue
   const key=month+':'+rule.branchId
   if(closed.has(key))continue
   if(covered.has(key))throw Error('Пересекающиеся правила Partner Fee')
   covered.set(key,{month,rule,native:[]})
  }
 }
 const rows=dailyExpenseRows.filter(r=>{
  if(!feeRow(r)||r.deleted_at)return true
  const slot=covered.get(String(r.expense_date).slice(0,7)+':'+String(r.branch_id))
  if(!slot)return true
  if(r.reviewedCategory==='partner_fee'&&r.reviewedProvenance)return false
  slot.native.push(r)
  return true
 })
 for(const [key,{month,rule,native}] of covered){
  if(native.length){
   if(native.length!==1||Math.round(Number(native[0].amount)*100)!==rule.amountCents)issues.push({month,branchId:rule.branchId,severity:'preliminary',reason:'recurring-partner-fee-native-mismatch'})
   continue
  }
  rows.push({id:'recurring-partner-fee:'+key,branch_id:rule.branchId,expense_date:month+'-01',amount:rule.amountCents/100,custom_category:'Partner Fee',reviewedCategory:'partner_fee',comment:'Ежемесячное начисление Partner Fee; не выплата и не движение кассы'})
 }
 return {rows,issues}
}
