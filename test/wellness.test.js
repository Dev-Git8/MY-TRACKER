import {test} from 'node:test'
import assert from 'node:assert/strict'
import {empty,wellnessScore,readBackup,futureLogs} from '../src/model.js'

const entry={sleep:480,exercise:15,sleepGoal:480,exerciseGoal:30,activity:'Walking'}
test('daily targets cap separately and partial days are allowed',()=>{
  assert.equal(wellnessScore(),null)
  assert.equal(wellnessScore(entry),75)
  assert.equal(wellnessScore({...entry,sleep:null,exercise:90}),50)
  assert.equal(wellnessScore({...entry,exercise:30}),100)
  assert.equal(wellnessScore({...entry,sleep:479,exercise:30}),99)
})
test('wellness backups validate dates, targets and duration',()=>{
  const backup=l=>JSON.stringify({...empty(),wellness:{'2026-01-02':l}})
  const data=readBackup(backup(entry))
  assert.equal(futureLogs(data,'2026-01-01'),true)
  assert.equal(futureLogs(data,'2026-01-02'),false)
  for(const patch of [{sleep:-1},{exercise:1441},{sleepGoal:0},{exercise:1.5},{sleep:null,exercise:null}]){
    assert.throws(()=>readBackup(backup({...entry,...patch})))
  }
})
