import React,{useEffect,useRef,useState} from 'react'
import {format} from './model'
import {milestones} from './milestones'
import './progress.css'

export function useAchievements(data,save,user,now){
  const [reward,setReward]=useState(null)
  const sequence=useRef(0)
  useEffect(()=>{
    if(!reward)return
    const timeout=setTimeout(()=>setReward(null),3000)
    return ()=>clearTimeout(timeout)
  },[reward])
  function update(next,action){
    const accepted=save(next)
    if(accepted===false||!user)return accepted
    if(!action){
      if(reward&&(next.tasks!==data.tasks||next.habits!==data.habits||next.goals!==data.goals))setReward(null)
      return
    }
    const event=milestones(data,next,now,action)
    if(event){
      setReward({...event,id:++sequence.current})
    }else if(action.undo)setReward(null)
  }
  return {update,reward}
}

export function ProgressBar({label,value,total,segments=false}){
  const ratio=total?Math.min(1,Math.max(0,value/total)):0
  const percent=ratio===1?100:Math.min(99,Math.round(100*ratio))
  return <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0}
    aria-valuemax={total} aria-valuenow={Math.min(value,total)} aria-valuetext={value+' of '+total}
    data-complete={ratio===1}>
    <div className="meter-track">
      <div className="meter-fill" style={{transform:'scaleX('+ratio+')'}}/>
      {segments&&total>1&&total<=12&&<i style={{'--interval':100/total+'%'}}/>}
    </div>
    <b key={percent}>{ratio>0&&!percent?'<1':percent}%</b>
  </div>
}

function Seal({kind}){
  return <svg className={'seal '+kind} viewBox="0 0 40 40" fill="none" stroke="currentColor"
    strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind==='flame'?<>
      <path className="flare" fill="currentColor" stroke="none" d="M20 37C5 37 2 22 10 13Q9 19 14 20C11 11 23 9 18 1Q30 7 27 19Q32 17 31 12C40 24 33 37 20 37Z"/>
      <path className="spark" fill="var(--text)" stroke="none" d="M20 34C14 34 12 27 16 23L17 26Q22 21 20 16C30 26 26 34 20 34Z"/>
    </>:<>
      <circle className="trace" cx="20" cy="20" r="16.5" pathLength="1"/>
      {kind==='target'?<><circle cx="20" cy="20" r="9"/><path d="M20 20 36 4m-6 0h6v6"/></>:
        <path className="mark" pathLength="1" d="m12 20 5.5 5.5L29 14"/>}
    </>}
  </svg>
}

function Celebration({reward,now}){
  const {day,total,streak,goal}=reward
  const title=day?'All tasks done':goal?'Goal reached':streak+'-day streak'
  const date=day===now?'Today':day&&format(day,{month:'short',day:'numeric'})
  const detail=day?date+' · '+total+' of '+total:goal|| (streak===1?'First day logged':'Streak extended')
  return <div className="milestone">
    <div className="burst" aria-hidden="true">
      {Array.from({length:12},(_,i)=><i key={i} style={{'--index':i%6,'--side':i<6?-1:1}}/>)}
    </div>
    <Seal kind={day?'check':goal?'target':'flame'}/>
    <div className="milestone-copy"><strong>{title}</strong><small>{detail}</small></div>
    {day&&streak&&<span className="bonus"><Seal kind="flame"/>{streak}-day streak</span>}
  </div>
}

export function Achievements({reward,now}){
  return <div className="milestone-space" role="status" aria-atomic="true">
    {reward&&<Celebration key={reward.id} reward={reward} now={now}/>}
  </div>
}
