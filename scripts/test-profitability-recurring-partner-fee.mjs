import assert from 'node:assert/strict'
import {applyRecurringPartnerFees} from '../src/recurring-partner-fees.mjs'
import {buildOperationalProfitability} from '../src/profitability-operational.mjs'
const branchRows=[{id:'b4',name:'BC4'},{id:'b5',name:'BC5'},{id:'closed',name:'Closed'}]
const closedPeriods=[{month:'2026-12',branchId:'closed'}]
const rules=branchRows.map(b=>({branchId:b.id,fromMonth:b.id==='closed'?'2026-12':'2026-11',amountCents:300000}))
const period={from:'2026-10-01',toExclusive:'2027-02-01'}
const revenueRows=['2026-10','2026-11','2026-12'].flatMap(month=>branchRows.map(b=>({id:b.id+month,branch_id:b.id,revenue_date:month+'-04',cash_amount:10000,bank_amount:0,wolt_amount:0}))).filter(r=>r.branch_id!=='closed'||r.revenue_date.startsWith('2026-12'))
const input={rules,period,branchRows,throughMonth:'2026-12',closedPeriods}
const base=applyRecurringPartnerFees({...input,dailyExpenseRows:[]})
assert.equal(base.rows.length,4)
assert.equal(new Set(base.rows.map(r=>r.id)).size,4)
const dsmf={id:'dsmf',branch_id:'b4',expense_date:'2026-11-30',amount:1993.64,custom_category:'DSMF',reviewedCategory:'dsmf'}
const oldFee={id:'old',branch_id:'b4',expense_date:'2026-11-01',amount:3000,reviewedCategory:'partner_fee',reviewedProvenance:{snapshotId:'previous'}}
const native={id:'native',branch_id:'b5',expense_date:'2026-11-30',amount:3000,expense_categories:{name:'Partner fee'}}
const withChanges=applyRecurringPartnerFees({...input,dailyExpenseRows:[dsmf,oldFee,native]})
assert.deepEqual(withChanges.issues,[])
assert.ok(withChanges.rows.includes(dsmf) && withChanges.rows.includes(native) && !withChanges.rows.includes(oldFee))
assert.equal(withChanges.rows.filter(r=>r.id!=='dsmf').reduce((n,r)=>n+r.amount,0),12000)
assert.equal(applyRecurringPartnerFees({...input,dailyExpenseRows:[{...native,amount:2900}]}).issues[0].reason,'recurring-partner-fee-native-mismatch')
assert.throws(()=>applyRecurringPartnerFees({...input,rules:[...rules,rules[0]],dailyExpenseRows:[]}),/Пересекающиеся/)
assert.throws(()=>applyRecurringPartnerFees({...input,rules:null,dailyExpenseRows:[]}),/Некорректные/)
assert.deepEqual(applyRecurringPartnerFees({...input,rules:[],dailyExpenseRows:[oldFee]}).rows,[oldFee])
const build=rows=>buildOperationalProfitability({branchRows,revenueRows,dailyExpenseRows:rows,employeeRows:[],supplierPurchases:[],salaryPeriods:[]},{period,bankRate:2,expenseName:r=>r.custom_category||r.expense_categories?.name,excludeExpense:()=>false,serviceCost:()=>0}).model
const before=build(base.rows),after=build(withChanges.rows)
assert.equal(Math.round((before.total.net-after.total.net)*100),199364)
assert.equal(after.branches.find(b=>b.id==='b5').monthly.find(m=>m.month==='2026-11').net,6200)
console.log('PASS monthly Partner Fee, unrelated DSMF, duplicate legacy/native protection, closed branch and real profit calculation')
