import { isMonth, fullMonthRange } from './profitability-range.mjs'

const REVENUE = [['daily_revenue_entries','revenue_date',true],['daily_revenue','revenue_date',true]]
const PURCHASE = [['supplier_purchases','purchase_date',true]]
const EXPENSE = [['daily_expenses','expense_date',true],['salary_periods','salary_month'],['monthly_branch_service_charge_cost','month']]
const DEBTS = [['supplier_ledger_enterprise_view','movement_date',false,true]]
const SOURCES = {
  overview: [...REVENUE,...EXPENSE,...PURCHASE], profitability: [...REVENUE,...EXPENSE,...PURCHASE],
  revenue: REVENUE, expenses: [...REVENUE,...EXPENSE,...PURCHASE], categories: [...REVENUE,...EXPENSE,...PURCHASE],
  purchases: PURCHASE, products: PURCHASE, suppliers: PURCHASE, debts: DEBTS, bazar: PURCHASE, export: [...REVENUE,...EXPENSE,...PURCHASE],
}
export function reportArchivePeriod(month, from='', to='') {
  if (from || to) return {from,to}
  if (isMonth(month)) return fullMonthRange(month,month)
  if (/^year:\d{4}$/.test(month)) return {from:month.slice(5)+'-01-01',to:month.slice(5)+'-12-31'}
  return {from:'',to:''}
}
export function reportOperationBranches(branches, ids = []) {
  const available = new Set(ids.map(String))
  return branches.filter(b=>b.is_active!==false||available.has(String(b.id)))
}
export function archiveReportBranchLabel(branch, lang='ru') {
  return branch.name+(branch.is_active===false?(lang==='az'?' · Arxiv':' · Архив'):'')
}
export async function readArchiveBranchEvidence(db, branches, tab, period, signal) {
  if (period.from && period.to && period.from>period.to) return []
  const checks=SOURCES[tab]||[]
  return (await Promise.all(branches.filter(b=>b.is_active===false).map(async branch=>{
    for(const [table,date,deleted,active] of checks){
      if(signal?.aborted) return null
      try {
        let query=db.from(table).select('branch_id').eq('branch_id',branch.id)
        if(deleted) query=query.is('deleted_at',null)
        if(active) query=query.eq('is_active',true)
        if(period.from) query=query.gte(date,period.from)
        if(period.to) query=query.lte(date,period.to)
        query=query.limit(1)
        if(signal && typeof query.abortSignal==='function')query=query.abortSignal(signal)
        const {data,error}=await query
        if(!error&&data?.some(r=>String(r.branch_id)===String(branch.id))) return String(branch.id)
      } catch { /* A failed source is not proof of presence. Try other sources. */ }
    }
    return null
  }))).filter(Boolean)
}
