import fs from 'node:fs'
import assert from 'node:assert/strict'

const shared = fs.readFileSync(new URL('../src/main.parts/part-00.jsxpart', import.meta.url), 'utf8')
const hooks = fs.readFileSync(new URL('../src/main.parts/part-02.jsxpart', import.meta.url), 'utf8')
const dashboard = fs.readFileSync(new URL('../src/main.parts/part-03.jsxpart', import.meta.url), 'utf8')
const reports = fs.readFileSync(new URL('../src/main.parts/part-04.jsxpart', import.meta.url), 'utf8')
const settings = fs.readFileSync(new URL('../src/main.parts/part-05.jsxpart', import.meta.url), 'utf8')

assert.ok(shared.includes('isServiceChargeStaffExpenseName'), 'Manual service-charge staff duplicates must be detectable')
assert.ok(dashboard.includes("expenseArticleMap.set('Service charge персоналу', serviceCostTotal)"), 'Dashboard must expose service charge as its own expense article')
assert.ok(dashboard.includes('revenue - expenses - salary - serviceCost - tax'), 'Dashboard profit must subtract service charge')
assert.ok(dashboard.includes("{ name: 'Service charge персоналу', amount: serviceForecast"), 'Profit forecast must include service charge as an expense')
assert.ok(reports.includes('supplierFoodCost + supplierHouseholdCost + salary + serviceCost + tax'), 'Profitability report must subtract service charge')
assert.ok(!reports.includes('Service charge персоналу (справочно, не входит в P&L)'), 'Service charge must not be informational-only')

assert.ok(hooks.includes('function useBranches(includeInactive = false, withStatus = false)'), 'Branch hook must support historical inactive branches')
assert.ok(hooks.includes("if (!includeInactive) query = query.eq('is_active', true)"), 'New-operation branch lists must contain active branches only')
assert.ok((dashboard.match(/useBranches\(true, true\)/g)||[]).length >= 2, 'Dashboard and Finance must keep archived branches in history')
assert.match(reports, /const \{ branches, loaded: reportBranchesLoaded \} = useBranches\(true, true\)/, 'Reports must keep archived branches and wait for their loading status')
const branchArchiveSql = fs.readFileSync(new URL('../supabase/migrations/20261202070000_admin_branch_archive.sql', import.meta.url), 'utf8')
assert.ok(settings.includes("rpc('rms_admin_set_branch_active'"), 'Settings must use the administrator-only archive/reactivate operation')
assert.match(branchArchiveSql, /update public\.branches b set is_active=p_is_active/)
assert.doesNotMatch(branchArchiveSql, /\bdelete\s+from\b/i)
assert.ok(settings.includes('data !== isActive'), 'Settings cannot claim a status change unless confirmed by the database')
assert.ok(settings.includes('История и прежние операции сохранятся'), 'Branch archive confirmation must explain history preservation')

for (const article of ['Поставщики / закупки', 'Take away / packaging', 'Хозтовары', 'Закупки поставщиков / прочее', 'Зарплаты', 'Service charge персоналу', 'Налог']) {
  assert.ok(dashboard.includes(article), `Dashboard expense breakdown is missing: ${article}`)
}

console.log('Service charge and branch lifecycle v423 checks passed')
