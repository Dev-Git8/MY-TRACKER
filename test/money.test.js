import assert from 'node:assert/strict'
import {test} from 'node:test'
import {blankFinance,parseMoney,decimal,money,totals,ledger,recorded,filterEntries,splitSpending,budgetStatus,financeCSV,changedFutureMoney,removeEntry} from '../src/money.js'
import {empty,stats,readBackup,futureLogs,activityHistory} from '../src/model.js'
import {repeatDates} from '../src/planning.js'

const day='2026-12-21'
const lunch={id:'lunch',type:'Expense',title:'Cafe',category:'Food',method:'UPI',day,amount:12345,planned:false,currency:'INR',note:'with tea'}
const entries=[lunch,
  {...lunch,id:'taxi',day:'2026-12-20',method:'Cash',category:'Travel',amount:555},
  {...lunch,id:'refund',type:'Refund',amount:1345},
  {...lunch,id:'salary',category:'Salary',type:'Income',amount:240000},
  {...lunch,id:'next',day:'2026-12-22',amount:1000,planned:true},
  {...lunch,id:'overdue',day:'2026-12-13',planned:true},
  {...lunch,id:'usd',currency:'USD'},
  {...lunch,id:'nov',day:'2026-11-30'}]
const budget={id:'cap',currency:'INR',month:'2026-12',category:'',amount:15000}
const f={currency:'INR',entries,budgets:[budget,{...budget,id:'cap2',category:'Food',amount:9500}]}
test('rupees and simple arithmetic are exact to one paise',()=>{
  assert.equal(parseMoney('0.1 + 0.2'),30)
  assert.equal(parseMoney('120 + 45.50 - .01'),16549)
  assert.equal(decimal(-1),'-0.01')
  assert.equal(money(12345678),'₹1,23,456.78')
  assert.equal(money(500),'₹5')
  for(const value of ['0','-1','5 - 6','0.001','','1e6','Infinity','2+','+2','5*2','1,2','1 2','999999999+2'])
    assert.equal(parseMoney(value),null,value)
})
test('daily and monthly cash flow is scoped to date, currency and recorded status',()=>{
  const rows=ledger(f)
  assert.deepEqual(totals(recorded(rows,day,day,day)),{expenses:12345,refunds:1345,income:240000,spent:11000,net:229000})
  const month=recorded(rows,'2026-12-01','2026-12-31',day)
  assert.equal(totals(month).spent,11555)
  assert.deepEqual(splitSpending(month,'category'),[['Food',11000],['Travel',555]])
  assert.deepEqual(splitSpending(month,'method'),[['UPI',11000],['Cash',555]])
  assert.equal(ledger({...f,currency:'USD'}).length,1)
  assert.equal(recorded([{...lunch,day:'2026-12-22'}],day,'2026-12-31',day).length,0)
  assert.equal(totals([{...lunch,type:'Refund'}]).spent,-12345)
})
test('overall and category budgets do not double count one another',()=>{
  assert.deepEqual(budgetStatus(f,'2026-12',day).map(b=>b.left),[3445,-1500])
  assert.deepEqual(budgetStatus(f,'2027-01',day),[])
  assert.deepEqual(budgetStatus({...f,currency:'USD'},'2026-12',day),[])
})
test('filters search text and payment method, then sort by amount',()=>{
  const rows=recorded(entries,'2026-12-01',day,day)
  assert.equal(filterEntries(rows,{query:'TEA',type:'Expense',method:'Cash'})[0].id,'taxi')
  assert.equal(filterEntries(rows,{order:'Largest'})[0].id,'salary')
  assert.equal(filterEntries(rows,{category:'Travel',method:'UPI'}).length,0)
})
test('finance data round trips with backups, old files still load and invalid amounts fail',()=>{
  const read=finance=>readBackup(JSON.stringify({...empty(),finance}))
  assert.deepEqual(read(f).finance,f)
  assert.deepEqual(read(undefined),empty())
  for(const invalid of [null,{}, {...f,currency:'ZZZ'},{...f,entries:[lunch,lunch]},{...f,budgets:[budget,{...budget,id:'cap3'}]},
    ...[{amount:-1},{amount:5.23},{type:'invalid'},{planned:1},{method:'unknown'},{day:'2026-02-29'},{amount:1e14},{title:'bad\0title'}].map(bad=>({...f,entries:[{...lunch,...bad}]}))]){
    assert.throws(()=>read(invalid))
  }
  assert.equal(blankFinance().currency,'INR')
})
test('bills stay planned after their due date, deleting a series preserves recorded history',()=>{
  const dates=repeatDates('2028-01-31','Monthly','2028-04-30')
  assert.deepEqual(dates,['2028-01-31','2028-02-29','2028-03-31','2028-04-30'])
  const items=dates.map((day,i)=>({...lunch,id:String(i),day,series:'s',planned:i!==0&&i!==2}))
  assert.equal(recorded(items,dates[0],dates[3],'2029-01-01').length,2)
  assert.deepEqual(removeEntry(items,items[1],true).map(t=>t.id),['0','2'])
  assert.equal(removeEntry(items,items[1],false).length,3)
})
test('same future transaction can survive time zone changes, new actuals are rejected',()=>{
  const next={...f,entries:[{...lunch,day:'2026-12-22'}]}
  assert.equal(futureLogs({ ...empty(),finance:f},day),false)
  assert.equal(futureLogs({ ...empty(),finance:next},day),true)
  assert.equal(changedFutureMoney(f,next,day),true)
  assert.equal(changedFutureMoney(next,next,day),false)
  assert.equal(changedFutureMoney(next,{...next,entries:[{...next.entries[0],amount:1}]},day),true)
})
test('money is independent of task streaks and productivity stats',()=>{
  const withMoney={...empty(),finance:f}
  assert.deepEqual(activityHistory(withMoney,day),activityHistory(empty(),day))
  assert.deepEqual(stats(withMoney,[day],day),stats(empty(),[day],day))
})
test('CSV quotes notes, preserves paise and neutralizes formula-like descriptions',()=>{
  const csv=financeCSV([{...lunch,title:'  =A1',note:'Tea, "green"\nsecond'}])
  assert.ok(csv.includes('123.45,INR'))
  assert.ok(csv.includes('"\'  =A1"'))
  assert.ok(csv.includes('"Tea, ""green""\nsecond"'))
})
