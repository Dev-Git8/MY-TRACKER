import {activityHistory} from './model.js'

export function dailyProgress(tasks,day){
  let total=0,done=0
  for(const task of tasks){
    if(task.day!==day)continue
    total++
    if(task.done)done++
  }
  return {total,done}
}

// Only called for a local check-in. Sync, imports, filtering and deleting
// the last open task must never replay a celebration.
export function milestones(before,after,now,action){
  if(action.undo)return null
  if(action.kind==='goal'){
    const old=before.goals?.find(g=>g.id===action.id)
    const goal=after.goals?.find(g=>g.id===action.id)
    return old&&goal&&goal.type==='Manual'&&!goal.archived&&goal.start<=now
      &&old.value<old.target&&goal.value>=goal.target&&goal.value>old.value
      ?{goal:goal.title}:null
  }
  if(!['task','habit'].includes(action.kind)||action.day>now)return null
  const result={}
  if(action.kind==='task'){
    const {total,done}=dailyProgress(after.tasks,action.day)
    const prior=dailyProgress(before.tasks,action.day)
    if(total&&done===total&&total===prior.total&&prior.done<done){
      result.day=action.day
      result.total=total
    }
  }
  const previous=activityHistory(before,now).current
  const current=activityHistory(after,now).current
  if(current>previous)result.streak=current
  return result.day||result.streak?result:null
}
