import React, {useLayoutEffect, useMemo, useRef, useState} from 'react'
import {activityHistory, dateLabel, format, move, range, week} from './model'
import './streak.css'

function Fire() {
  return <svg className="fire" viewBox="0 0 64 80" aria-hidden="true">
    <defs>
      <linearGradient id="fire-edge" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#ffda35"/><stop offset=".55" stopColor="#ff9012"/>
        <stop offset="1" stopColor="#fc5615"/>
      </linearGradient>
      <linearGradient id="fire-heart" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#ffb720"/><stop offset="1" stopColor="#fff36d"/>
      </linearGradient>
    </defs>
    <g fill="#ffbf26">
      <circle className="ember" cx="14" cy="35" r="1.9"/>
      <circle className="ember" cx="41" cy="20" r="1.7"/>
      <circle className="ember" cx="53" cy="37" r="1.4"/>
    </g>
    <path className="blaze" fill="url(#fire-edge)" d="M32 74C13 74 3 56 11 39Q12 47 18 48C15 31 35 27 27 7C39 14 48 26 44 39Q50 36 50 28C67 48 56 74 32 74Z"/>
    <path className="heart" fill="url(#fire-heart)" d="M33 72C18 72 14 57 21 47L24 53C24 43 36 39 34 27C46 38 36 49 43 53Q46 51 47 45C55 59 45 72 33 72Z"/>
    <path className="core" fill="#fff7bc" d="M32 72C20 71 27 59 31 55Q34 51 33 47C45 65 40 71 32 72Z"/>
  </svg>
}

function DayFire({index}) {
  // Offset the flicker so adjacent days don't pulse in unison.
  return <svg className="day-fire" viewBox="0 0 16 18" aria-hidden="true"
    style={{'--phase':-(index*317%1300)+'ms'}}>
    <path fill="url(#fire-edge)" d="M8 17C2 17 0 11 3 7Q3 9 5 10C4 6 10 5 7 1Q13 4 12 10Q14 9 13 6C17 12 14 17 8 17Z"/>
    <path fill="#fff077" d="M8 17C4 17 4 13 5 11Q5 13 7 13Q6 11 9 7Q9 10 11 12C13 15 10 17 8 17Z"/>
  </svg>
}

const monthFormat = new Intl.DateTimeFormat('en-US',{month:'short'})
const arrowOffsets = {ArrowUp:-1, ArrowDown:1, ArrowLeft:-7, ArrowRight:7}

function Heatmap({counts,now,day,onSelect}) {
  const grid=useRef(null)
  const [columns,setColumns]=useState(26)
  useLayoutEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{
      // Size the visible history to fit without horizontal scrolling.
      setColumns(Math.max(10,Math.min(52,Math.floor(entry.contentRect.width/14))))
    })
    observer.observe(grid.current)
    return ()=>observer.disconnect()
  },[])
  const dates=useMemo(()=>range(move(week(now)[0],-7*(columns-1)),columns*7),[now,columns])
  const last=dates.indexOf(now)
  const selected=day<=now&&dates.includes(day)?day:now
  function navigate(event,index) {
    const offset=arrowOffsets[event.key]
    if(!offset)return
    event.preventDefault()
    const next=grid.current.querySelectorAll('button')[index+offset]
    next?.focus()
  }
  return <div className="heatmap">
    <div className="daylabels" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span></div>
    <div className="weeks" ref={grid} style={{'--weeks':columns}} role="group" aria-label="Daily completions. Use arrow keys to explore dates.">
      {Array.from({length:columns},(_,i)=>{
        const monday=dates[i*7]
        const newMonth=Number(monday.slice(-2))<=7
        return <div className="heatweek" key={monday}>
          <span className="monthlabel">{newMonth&&i<columns-1&&monthFormat.format(new Date(monday+'T12:00:00'))}</span>
          {dates.slice(i*7,i*7+7).map((d,j)=>{
            const index=i*7+j
            if(index>last)return <span key={d}/>
            const count=counts.get(d)||0
            const label=count===1?'1 completion':count+' completions'
            return <button key={d} className="heatday" data-level={Math.min(4,Math.ceil(count/2))}
              aria-label={dateLabel(d)+', '+label} aria-pressed={day===d}
              tabIndex={d===selected?0:-1} onKeyDown={event=>navigate(event,index)}
              onClick={()=>onSelect(d)}>
              {count>0&&<DayFire index={index}/>}
              <span className="heatinfo" style={{'--anchor':i<5?'15%':i>=columns-5?'92%':'50%'}}>
                {format(d,{month:'short',day:'numeric'})} · {label}
              </span>
            </button>
          })}
        </div>
      })}
    </div>
  </div>
}

export default function Streak({data,now,day,onSelect,boosted}) {
  const {counts,current,best}=useMemo(()=>activityHistory(data,now),[data.tasks,data.habits,now])
  return <section className="card streak" aria-label="Activity streak">
    <div className="streak-summary" data-boosted={boosted}>
      <Fire/>
      <div aria-live="polite">
        <h2><span key={current}>{current}-day streak</span></h2>
        <p>Personal best <b>{best} {best===1?'day':'days'}</b></p>
      </div>
    </div>
    <Heatmap counts={counts} now={now} day={day} onSelect={onSelect}/>
  </section>
}
