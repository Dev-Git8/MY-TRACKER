// Monetary values are stored in hundredths of one currency. No exchange rates.
export const currencies=['INR','USD','EUR','GBP','AED','CAD','AUD','SGD']
export const types=['Expense','Income','Refund']
export const methods=['UPI','Cash','Debit card','Credit card','Bank transfer','Wallet','Other']
export const expenseCategories=['Food','Groceries','Transport','Shopping','Housing','Bills','Subscriptions','Health','Education','Entertainment','Travel','Other']
export const incomeCategories=['Salary','Freelance','Interest','Gift','Other']
export const blankFinance=()=>({currency:'INR',entries:[],budgets:[]})
const maxAmount=99999999999
const amountOK=n=>Number.isSafeInteger(n)&&n>0&&n<=maxAmount
const textOK=(s,length)=>typeof s==='string'&&s.length<=length&&!s.includes('\0')
const labelOK=(s,length)=>textOK(s,length)&&!!s.trim()&&s.trim()===s
export function validFinance(f,validDay){
  if(f===undefined)return true
  if(!f||!currencies.includes(f.currency)||!Array.isArray(f.entries)||!Array.isArray(f.budgets)
    ||f.entries.length>40000||f.budgets.length>10000)return false
  const ids=new Set()
  const valid=t=>{
    if(!t||!labelOK(t.id,80)||ids.has(t.id)||!amountOK(t.amount)||!currencies.includes(t.currency))return false
    ids.add(t.id)
    return true
  }
  const keys=new Set()
  return f.entries.every(t=>valid(t)&&validDay(t.day)&&types.includes(t.type)&&methods.includes(t.method)
    &&labelOK(t.category,40)&&textOK(t.title,100)&&textOK(t.note,500)&&typeof t.planned==='boolean'
    &&(t.series===undefined||labelOK(t.series,80)))&&f.budgets.every(b=>{
      if(!valid(b)||typeof b.month!=='string'||!validDay(b.month+'-01')||!(b.category===''||labelOK(b.category,40)))return false
      const key=[b.currency,b.month,b.category.toLowerCase()].join('|')
      if(keys.has(key))return false
      keys.add(key)
      return true
    })
}

// Accept simple sums without evaluating arbitrary expressions or rounding decimals.
export function parseMoney(input){
  if(typeof input!=='string'||input.length>120)return null
  const parts=input.trim().split(/([+-])/)
  let total=0
  for(let i=0;i<parts.length;i+=2){
    const part=parts[i].trim()
    if(!/^(?:\d{1,9}(?:\.\d{1,2})?|\.\d{1,2})$/.test(part))return null
    const [whole,cents='']=part.split('.')
    total+=(parts[i-1]==='-'?-1:1)*(Number(whole)*100+Number(cents.padEnd(2,'0')))
  }
  return amountOK(total)?total:null
}

export const decimal=n=>(n<0?'-':'')+Math.floor(Math.abs(n)/100)+'.'+String(Math.abs(n)%100).padStart(2,'0')
const formats=new Map()
export function money(n,currency='INR'){
  const key=currency+(n%100?'fraction':'whole')
  if(!formats.has(key))formats.set(key,new Intl.NumberFormat(currency==='INR'?'en-IN':'en-US',
    {style:'currency',currency,minimumFractionDigits:n%100?2:0,maximumFractionDigits:2}))
  return formats.get(key).format(n/100)
}

export function ledger(f){
  return f.entries.filter(t=>t.currency===f.currency)
}
export const recorded=(rows,start,end,now)=>rows.filter(t=>!t.planned&&t.day>=start&&t.day<=end&&t.day<=now)
export const spent=t=>t.type==='Income'?0:t.type==='Refund'?-t.amount:t.amount
export function totals(rows){
  let expenses=0,income=0,refunds=0
  for(const t of rows){
    if(t.type==='Income')income+=t.amount
    else if(t.type==='Refund')refunds+=t.amount
    else expenses+=t.amount
  }
  return {expenses,income,refunds,spent:expenses-refunds,net:income+refunds-expenses}
}
export function splitSpending(rows,field){
  const groups=new Map()
  for(const t of rows){
    if(t.type==='Income')continue
    const label=t[field]
    groups.set(label,(groups.get(label)||0)+spent(t))
  }
  return [...groups].sort((a,b)=>b[1]-a[1])
}
export function budgetStatus(f,month,now){
  const rows=recorded(ledger(f),month+'-01',month+'-31',now)
  const categories=new Map(splitSpending(rows,'category'))
  const total=totals(rows).spent
  return f.budgets.filter(b=>b.month===month&&b.currency===f.currency).sort((a,b)=>a.category.localeCompare(b.category)).map(b=>{
    const used=b.category?(categories.get(b.category)||0):total
    return {...b,used,left:b.amount-used}
  })
}
export function filterEntries(rows,{query='',category='',method='',type='',order='Latest'}={}){
  const q=query.trim().toLowerCase()
  return rows.filter(t=>(!category||t.category===category)&&(!type||t.type===type)&&(!method||t.method===method)
    &&(!q||[t.title,t.note,t.method,t.category,t.type,t.day,decimal(t.amount)].join(' ').toLowerCase().includes(q)))
    .sort((a,b)=>order==='Largest'?b.amount-a.amount:order==='Oldest'?a.day.localeCompare(b.day):b.day.localeCompare(a.day))
}
export function removeEntry(entries,t,following){
  return entries.filter(e=>e.id!==t.id&&!(following&&t.series&&t.series===e.series&&e.currency===t.currency&&e.day>=t.day&&e.planned))
}
export function hasFutureMoney(f,day){
  return f?.entries.some(t=>!t.planned&&t.day>day)??false
}
export function changedFutureMoney(old,next,day){
  const before=new Map((old?.entries||[]).map(t=>[t.id,t]))
  return next?.entries.some(t=>{
    if(t.planned||t.day<=day)return false
    const original=before.get(t.id)
    return !original||['day','planned','currency','amount','type','method','category','title','note','series'].some(k=>t[k]!==original[k])
  })??false
}
function cell(value){
  // A spreadsheet should treat user-provided labels and notes as text.
  const safe=/^[\s\uFEFF]*[=+\-@]/.test(value)?"'"+value:value
  return '"'+safe.replaceAll('"','""')+'"'
}
export function financeCSV(rows){
  return '\uFEFFDate,Type,Amount,Currency,Category,Payment method,Description,Notes,Status\r\n'+rows.map(t=>
    [t.day,t.type,decimal(t.amount),t.currency,cell(t.category),cell(t.method),cell(t.title),cell(t.note),t.planned?'Planned':'Recorded'].join(',')
  ).join('\r\n')
}
