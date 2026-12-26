import React,{useState} from 'react'
import {Plus,ChevronLeft,ChevronRight,CalendarDays,Search,Download,Copy,PenLine,Repeat2} from 'lucide-react'
import {IconButton,useBook} from './Book'
import {dateLabel,format,month,monthShift,move,week} from './model'
import {blankFinance,currencies,ledger,recorded,totals,money,budgetStatus,splitSpending,filterEntries,financeCSV,types,methods} from './money'
import './finance.css'
export {EntryEditor,BudgetEditor} from './MoneyEditors'

const short=d=>format(d,{day:'numeric',month:'short'})
const monthTitle=d=>format(d,{month:'long',year:'numeric'})
const fmtRange=days=>short(days[0])+' – '+short(days.at(-1))+', '+days.at(-1).slice(0,4)
const daily=d=>format(d,{weekday:'short',month:'short',day:'numeric',year:'numeric'})
const byDate=(a,b)=>a.day.localeCompare(b.day)

function preview(now){
  const entries=[
    ['Lunch','Food',245,'UPI',0],['Metro','Transport',55,'UPI',0],['Notebook','Shopping',120,'Cash',0],
    ['Market','Groceries',860,'Debit card',-1],['Coffee','Food',130,'UPI',-2],['Train','Transport',380,'Cash',-4],
    ['Freelance project','Freelance',8500,'Bank transfer',-5],['Phone bill','Bills',499,'UPI',3]
  ].map(([title,category,amount,method,offset],i)=>({title,category,amount:amount*100,method,id:'demo'+i,note:'',currency:'INR',
    type:category==='Freelance'?'Income':'Expense',day:move(now,offset),planned:offset>0}))
  return {currency:'INR',entries,budgets:[{id:'demo',amount:1000000,month:now.slice(0,7),currency:'INR',category:''}]}
}

function Tabs({options,active,choose,label}){
  return <div role="group" aria-label={label} className="segmented">{options.map(t=>
    <button key={t} aria-pressed={active===t} onClick={()=>choose(t)}>{t}</button>)}</div>
}
function BudgetList({f,day,now,open,fmt}){
  const budgets=budgetStatus(f,day.slice(0,7),now)
  return <section className="limits">
    <div className="row"><h2>Budgets</h2><button className="text-btn" onClick={()=>open({kind:'budget'})}><Plus/>Set budget</button></div>
    <small>{monthTitle(day)} · monthly limits</small>
    {!budgets.length&&<p className="empty">Set a spending limit for the month or for one category.</p>}
    {budgets.map(b=><button className="limit" key={b.id} onClick={()=>open({kind:'budget',item:b})}>
      <span className="row"><b>{b.category||'All spending'}</b><PenLine/></span>
      <progress aria-hidden="true" value={Math.max(0,b.used)} max={b.amount}/>
      <span className="row"><small>{fmt(b.used)} of {fmt(b.amount)}</small>
        <strong className={b.left<0?'exceeded':''}>{fmt(Math.abs(b.left))} {b.left<0?'over':'left'}</strong></span>
    </button>)}
  </section>
}
function SpendingChart({day,now,rows,fmt,select,yearly}){
  const dates=yearly?Array.from({length:12},(_,i)=>day.slice(0,4)+'-'+String(i+1).padStart(2,'0')+'-01'):month(day)
  const bucket=d=>d.slice(0,yearly?7:10)
  const values=new Map()
  for(const t of rows)if(!t.planned&&t.day<=now&&t.type==='Expense'){
    const k=bucket(t.day)
    values.set(k,(values.get(k)||0)+t.amount)
  }
  const high=Math.max(1,...dates.map(d=>values.get(bucket(d))||0))
  const [hover,set]=useState('')
  const highlight=dates.includes(hover)?hover:dates.find(d=>bucket(d)===bucket(day))
  const caption=d=>(yearly?format(d,{month:'long'}):short(d))+' · '+fmt(values.get(bucket(d))||0)
  return <section className="spend-plot">
    <div className="row"><h2>Spending</h2><strong>{highlight&&caption(highlight)}</strong></div>
    <small>{yearly?day.slice(0,4):monthTitle(day)} · expenses before refunds</small>
    <div className="bars" onMouseLeave={()=>set('')} onBlur={()=>set('')}>
      {dates.map((d,i)=>{
        const n=values.get(bucket(d))||0
        return <button key={d} aria-label={'View '+caption(d)} aria-pressed={bucket(d)===bucket(day)}
          onFocus={()=>set(d)} onMouseEnter={()=>set(d)} onClick={()=>{set('');select(d)}}>
          <i style={{height:Math.max(n?4:0,n/high*100)+'%','--i':i}}/>
          <span>{yearly?format(d,{month:'narrow'}):i===0||(i+1)%5===0?i+1:''}</span>
        </button>
      })}
    </div>
  </section>
}
function Breakdown({rows,fmt}){
  const [view,choose]=useState('Category')
  const groups=splitSpending(rows,view==='Category'?'category':'method')
  const max=Math.max(1,...groups.map(g=>g[1]))
  return <section className="cash-groups">
    <div className="row"><h2>Where it went</h2><Tabs options={['Category','Method']} active={view} choose={choose} label="Group spending"/></div>
    {!groups.length&&<p className="empty">Your spending breakdown will appear here.</p>}
    {groups.map(([name,total])=><div className="log-line" key={name}>
      <span>{name}</span><progress aria-hidden="true" value={Math.max(0,total)} max={max}/><b>{fmt(total)}</b>
    </div>)}
  </section>
}
function exportRows(rows,currency){
  const link=document.createElement('a')
  const url=URL.createObjectURL(new Blob([financeCSV(rows)],{type:'text/csv;charset=utf-8'}))
  link.href=url
  link.download='Daybook-'+currency+'-transactions.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
}
const defaults={query:'',category:'',method:'',type:'',order:'Latest'}
function History({rows,plans,fmt,open,now,currency,startPlanned}){
  const [tab,change]=useState(startPlanned?'Planned':'Recorded')
  const planned=tab==='Planned'
  const [filters,set]=useState(startPlanned?{...defaults,order:'Oldest'}:defaults)
  const [limit,show]=useState(30)
  const all=planned?plans:rows
  const reset=()=>{set({...defaults,order:planned?'Oldest':'Latest'});show(30)}
  const field=k=>({value:filters[k],onChange:e=>{set({...filters,[k]:e.target.value});show(30)}})
  const found=filterEntries(all,filters)
  const s=totals(found)
  const cats=[...new Set(all.map(t=>t.category))].sort()
  return <section className="cash-history">
    <div className="row">
      <h2>Transactions</h2>
      <button className="text-btn" disabled={!found.length} onClick={()=>exportRows(found,currency)}><Download/>Export CSV</button>
    </div>
    <div className="row cash-tabs"><Tabs options={['Recorded','Planned']} active={tab} label="Transaction status"
      choose={next=>{change(next);set({...defaults,order:next==='Planned'?'Oldest':'Latest'});show(30)}}/>
      <small>{planned?'All dates · excluded from totals':plans.length?plans.length+' planned across all dates':'Selected period'}</small></div>
    <div className="filters">
      <label className="search"><Search/><input aria-label="Search transactions" type="search" placeholder="Search transactions" {...field('query')}/></label>
      <select aria-label="Transaction type" {...field('type')}><option value="">All types</option>{types.map(t=><option key={t}>{t}</option>)}</select>
      <select aria-label="Transaction category" {...field('category')}><option value="">All categories</option>{cats.map(t=><option key={t}>{t}</option>)}</select>
      <select aria-label="Payment filter" {...field('method')}><option value="">All methods</option>{methods.map(t=><option key={t}>{t}</option>)}</select>
      <select aria-label="Sort transactions" {...field('order')}>{['Latest','Oldest','Largest'].map(t=><option key={t}>{t}</option>)}</select>
    </div>
    <div className="row cash-match"><small>{found.length} {found.length===1?'entry':'entries'} · {fmt(s.spent)} {planned?'planned spending':'spent'} · {fmt(s.income)} income</small>
      {(filters.query||filters.type||filters.method||filters.category)&&<button className="text-btn" onClick={reset}>Clear filters</button>}</div>
    {!found.length&&<p className="empty">{all.length?'No matching transactions.':planned?'No planned transactions.':'Nothing recorded in this period.'}</p>}
    {found.slice(0,limit).map(t=><div className="cash-row" key={t.id}>
      <button className="cash-edit" aria-label={'Edit '+(t.title||t.category)+' '+fmt(t.amount)} onClick={()=>open({kind:'money',item:t})}>
        <span>{t.title||t.category}{t.series&&<Repeat2 aria-label="Repeating"/>}
          <small>{daily(t.day)} · {t.category} · {t.method}</small>
          {t.note&&<small className="cash-note">{t.note}</small>}</span>
        <strong>{t.type==='Expense'?'−':'+'}{fmt(t.amount)}
          <small>{t.type}{planned&&t.day<now?' · Overdue':''}</small></strong>
      </button>
      {planned?<button className="text-btn" disabled={t.day>now} onClick={()=>open({kind:'money',item:t,post:true})}>{t.day>now?'Upcoming':'Confirm'}</button>:
        <IconButton label={'Duplicate '+(t.title||t.category)} onClick={()=>open({kind:'money',item:t,copy:true})}><Copy/></IconButton>}
    </div>)}
    {limit<found.length&&<button className="add" onClick={()=>show(limit+30)}>Show more</button>}
  </section>
}

export function Finance({saved}){
  const {data,day,now,user,open,update,visit}=useBook()
  const [period,choose]=useState('Day')
  const f=user?(data.finance||blankFinance()):preview(now)
  const currency=f.currency
  const fmt=n=>money(n,currency)
  const rows=ledger(f)
  const plans=rows.filter(t=>t.planned).sort(byDate)
  const due=plans.filter(t=>t.day<=now)
  const year=day.slice(0,4)
  const dates=period==='Day'?[day]:period==='Week'?week(day):period==='Month'?month(day):[year+'-01-01',year+'-12-31']
  const rangeRows=recorded(rows,dates[0],dates.at(-1),now)
  const s=totals(rangeRows)
  const title=period==='Day'?daily(day):period==='Week'?fmtRange(dates):period==='Month'?monthTitle(day):year
  const go=d=>visit('Finance',d)
  const step=n=>go(period==='Day'?move(day,n):period==='Week'?move(day,n*7):monthShift(day,n*(period==='Month'?1:12)))
  return <div className="finance">
    <div className="row cash-head">
      <div className="page-index">Finance</div>
      <select aria-label="Ledger currency" title="Each currency has separate transactions and budgets" value={currency}
        onChange={e=>update({...data,finance:{...f,currency:e.target.value}})}>
        {currencies.map(c=><option key={c}>{c}</option>)}
      </select>
      <div className="spacer"/>
      <button className="primary" onClick={()=>open({kind:'money'})}><Plus/>Add transaction</button>
    </div>
    {!user&&<p className="hint">Sample transactions · Sign up or log in to track your own spending.</p>}
    <div className="row cash-title">
      <h1 key={title}>{title}</h1>
      <label className="picker"><CalendarDays/><input type="date" aria-label="Choose finance date" value={day} onChange={e=>{if(e.target.value)go(e.target.value)}}/></label>
      <div className="spacer"/>
      <div className="navdate"><IconButton label="Previous finance period" onClick={()=>step(-1)}><ChevronLeft/></IconButton>
        <button className="today" onClick={()=>{choose('Day');go(now)}}>Today</button>
        <IconButton label="Next finance period" onClick={()=>step(1)}><ChevronRight/></IconButton></div>
    </div>
    <div className="row cash-tabs">
      <Tabs label="Finance period" options={['Day','Week','Month','Year']} choose={choose} active={period}/>
      <small>Separate totals per currency · no conversion</small>
    </div>
    <div className="cash-totals">
      <div><span>Spent</span><strong>{fmt(s.spent)}</strong><small>{fmt(s.expenses)} expenses − {fmt(s.refunds)} refunds</small></div>
      <div><span>Income</span><strong>{fmt(s.income)}</strong><small>Recorded in this period</small></div>
      <div><span>Net cash flow</span><strong>{fmt(s.net)}</strong><small>Income minus spending</small></div>
    </div>
    {!!due.length&&<div className="row cash-due"><span>{due.length} planned {due.length===1?'entry is':'entries are'} due</span>
      <button onClick={()=>open({kind:'money',item:due[0],post:true})}>Review {due[0].title||due[0].category} · {fmt(due[0].amount)} →</button></div>}
    <div className="cash-columns">
      <SpendingChart day={day} now={now} rows={rows} fmt={fmt} yearly={period==='Year'}
        select={d=>{choose(period==='Year'?'Month':'Day');go(d)}}/>
      <BudgetList {...{f,day,now,open,fmt}}/>
    </div>
    <div className="cash-columns">
      <History key={period+day+currency+(saved?.key||'')} rows={rangeRows}
        startPlanned={saved?.currency===currency?saved.planned:dates[0]>now} {...{plans,fmt,open,now,currency}}/>
      <Breakdown rows={rangeRows} fmt={fmt}/>
    </div>
  </div>
}
