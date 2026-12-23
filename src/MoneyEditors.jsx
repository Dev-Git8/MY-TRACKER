import React,{useState} from 'react'
import {Trash2} from 'lucide-react'
import {useBook,Modal,IconButton,uid} from './Book'
import {move,validDay,format,today,monthShift} from './model'
import {repeatDates} from './planning'
import {blankFinance,ledger,expenseCategories,incomeCategories,types,methods,money,decimal,parseMoney,removeEntry,validFinance} from './money'

export function categoryNames(f,income=false){
  return [...new Set([...(income?incomeCategories:expenseCategories),
    ...ledger(f).filter(t=>(t.type==='Income')===income).map(t=>t.category),
    ...(income?[]:f.budgets.filter(t=>t.currency===f.currency&&t.category).map(b=>b.category))])]
}
function Category({value,change,options,overall=false}){
  const [custom,set]=useState(false)
  return <>
    <label>Category<select value={custom?'__new__':value} onChange={e=>{
      const add=e.target.value==='__new__'
      set(add)
      change(add?'':e.target.value)
    }}>
      {overall&&<option value="">All spending</option>}
      {options.map(c=><option key={c} value={c}>{c}</option>)}
      <option value="__new__">New category…</option>
    </select></label>
    {custom&&<label>Category name<input maxLength="40" required pattern=".*[^ ].*" value={value}
      onChange={e=>change(e.target.value)} placeholder="e.g. Pets"/></label>}
  </>
}
function canonical(list,name){
  return list.find(c=>c.toLowerCase()===name.trim().toLowerCase())||name.trim()
}
function Amount({value,change,currency}){
  const n=parseMoney(value)
  return <label>Amount ({currency})
    <input aria-label={'Amount ('+currency+')'} inputMode="decimal" autoComplete="off" placeholder="0.00" maxLength="120" value={value} onChange={e=>change(e.target.value)} required/>
    <small>{!value?'You can add amounts, e.g. 120 + 45.50':!n?'Enter a positive total with up to two decimal places.':money(n,currency)}</small>
  </label>
}
export function EntryEditor({item,post=false,copy=false}){
  const {data,update,day,now,visit,close}=useBook()
  const f=data.finance||blankFinance()
  const editing=item&&!copy
  const [v,set]=useState(item?{...item,day:copy?day:item.day,planned:copy?day>now:post?false:item.planned,amount:decimal(item.amount)}
    :{amount:'',category:'Food',type:'Expense',method:'UPI',title:'',note:'',day,planned:day>now})
  const [repeat,setRepeat]=useState('Never')
  const [until,setUntil]=useState(move(day,90))
  const [remove,ask]=useState(false)
  const [error,warn]=useState('')
  const patch=change=>{set({...v,...change});warn('')}
  const field=k=>({value:v[k],onChange:e=>patch({[k]:e.target.value})})
  const options=categoryNames(f,v.type==='Income')
  const planned=v.planned||v.day>now
  const dates=validDay(v.day)&&(repeat==='Never'||validDay(until)&&until<=move(v.day,365))?repeatDates(v.day,repeat,until):[]
  const amount=parseMoney(v.amount)
  function commit(entries,saved=null){
    const finance={...f,entries}
    if(!validFinance(finance,validDay))return warn('Check the dates, category and amount, then try again.')
    if(update({...data,finance})!==false){
      close()
      if(saved)visit('Finance',saved.day,{key:uid(),planned:saved.planned,currency:saved.currency})
    }
  }
  function save(e){
    e.preventDefault()
    if(!amount||!dates.length||!v.category.trim()||v.category.trim()==='__new__')return warn('Check the amount, category and dates.')
    const series=editing?item.series:dates.length>1?uid():undefined
    const additions=dates.map((d,i)=>({...v,id:editing?item.id:uid(),currency:f.currency,amount,title:v.title.trim(),note:v.note.trim(),
      category:canonical(options,v.category),day:d,planned:planned||i>0||d>today(),series}))
    commit(editing?f.entries.map(t=>t.id===item.id?additions[0]:t):[...additions,...f.entries],additions[0])
  }
  return <Modal title={copy?'Duplicate transaction':post?'Confirm payment':editing?'Edit transaction':'Add transaction'}>
    {remove?<><p>Delete {item.title||item.category} for {money(item.amount,f.currency)}? This cannot be undone.</p>
      <div className="actions cash-actions"><button onClick={()=>ask(false)}>Cancel</button>
        {item.series&&<button className="danger" onClick={()=>commit(removeEntry(f.entries,item,true))}>This and later plans</button>}
        <button className="danger" onClick={()=>commit(removeEntry(f.entries,item,false))}>Delete</button></div></>:
    <form className="cash-form" onSubmit={save}>
      <div className="segmented">{types.map(type=><button type="button" key={type} aria-pressed={v.type===type}
        onClick={()=>{if(type!==v.type)patch({type,category:type==='Income'?'Salary':'Food'})}}>{type}</button>)}</div>
      <Amount currency={f.currency} value={v.amount} change={amount=>patch({amount})}/>
      <div className="field-pair">
        <label>Date<input type="date" min="0001-01-01" max="9999-12-31" required {...field('day')}/></label>
        <label>Payment method<select {...field('method')}>{methods.map(m=><option key={m}>{m}</option>)}</select></label>
      </div>
      <Category key={v.type} value={v.category} change={category=>patch({category})} options={options}/>
      <label>Description<input placeholder="e.g. Lunch at the café" maxLength="100" {...field('title')}/></label>
      <label className="inline-field"><input type="checkbox" checked={planned} disabled={v.day>now} onChange={e=>patch({planned:e.target.checked})}/>Planned · exclude from totals</label>
      {!editing&&<div className="field-pair">
        <label>Repeat<select value={repeat} onChange={e=>setRepeat(e.target.value)}>{['Never','Daily','Weekly','Monthly'].map(r=><option key={r}>{r}</option>)}</select></label>
        {repeat!=='Never'&&<label>Through<input type="date" required min={v.day} max={validDay(v.day)?move(v.day,365):undefined} value={until} onChange={e=>setUntil(e.target.value)}/></label>}
      </div>}
      {repeat!=='Never'&&<small>{dates.length} entries. Repeats are planned until you confirm each one. Choose an end date within 365 days.</small>}
      {editing&&item.series&&<small>Changes apply to this occurrence only.</small>}
      <label>Notes<textarea rows="2" placeholder="Optional · omit bank and card details" maxLength="500" {...field('note')}/></label>
      <div className="actions">
        {editing&&<IconButton type="button" label="Delete transaction" onClick={()=>ask(true)}><Trash2/></IconButton>}
        <div className="spacer"/><button type="button" onClick={close}>Cancel</button>
        <button className="primary" disabled={!amount||!dates.length||!v.category.trim()}>{planned?'Save plan':editing?'Save changes':'Save transaction'}</button>
      </div>
    </form>}
    {error&&<p role="alert">{error}</p>}
  </Modal>
}

export function BudgetEditor({item}){
  const {data,update,day,close}=useBook()
  const f=data.finance||blankFinance()
  const [value,set]=useState(item?decimal(item.amount):'')
  const [category,change]=useState(item?.category||'')
  const [error,warn]=useState('')
  const [remove,ask]=useState(false)
  const month=item?.month||day.slice(0,7)
  const options=categoryNames(f)
  const amount=parseMoney(value)
  const others=f.budgets.filter(b=>!item||b.id!==item.id)
  const label=canonical(options,category)
  const previous=monthShift(month+'-01',-1).slice(0,7)
  const matching=m=>b=>b.currency===f.currency&&b.month===m&&b.category===label
  const prior=others.find(matching(previous))
  function commit(budgets){
    const finance={...f,budgets}
    if(!validFinance(finance,validDay))return warn('Check the amount and category.')
    if(update({...data,finance})!==false)close()
  }
  function save(e){
    e.preventDefault()
    if(others.some(matching(month)))return warn('This budget already exists. Edit the existing limit instead.')
    if(category&&!label||label==='__new__')return warn('Choose a different category name.')
    commit([...others,{currency:f.currency,month,category:label,amount,id:item?.id||uid()}])
  }
  return <Modal title={item?'Edit budget':'Set budget'}>
    <p>{format(month+'-01',{month:'long',year:'numeric'})} · {f.currency}</p>
    {remove?<><p>Remove this spending limit? Your transactions will stay.</p>
      <div className="actions"><button onClick={()=>ask(false)}>Cancel</button><button className="danger" onClick={()=>commit(others)}>Remove</button></div></>:
    <form onSubmit={save} className="cash-form">
      <Amount currency={f.currency} value={value} change={set}/>
      <Category value={category} change={c=>{change(c);warn('')}} options={options} overall/>
      {prior&&<button type="button" className="add" onClick={()=>set(decimal(prior.amount))}>Use last month’s limit of {money(prior.amount,f.currency)}</button>}
      <small>Category limits sit inside your overall monthly budget. Refunds reduce spending.</small>
      {error&&<p role="alert">{error}</p>}
      <div className="actions">{item&&<IconButton type="button" label="Delete budget" onClick={()=>ask(true)}><Trash2/></IconButton>}
        <div className="spacer"/><button type="button" onClick={close}>Cancel</button><button className="primary" disabled={!amount}>Save budget</button></div>
    </form>}
  </Modal>
}
