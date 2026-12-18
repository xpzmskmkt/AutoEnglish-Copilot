'use strict'

function normalizeTarget(value = 100) {
  if (!Number.isInteger(value) || value < 0 || value > 100)
    throw new RangeError('目标正确率须为 0 到 100 的整数')
  return value
}

function summarize(items, target) {
  target = normalizeTarget(target)
  let sum = 0, count = 0, below = 0
  for (const item of items) {
    const score = item?.acc
    if (!Number.isFinite(score) || score < 0 || score > 100) continue
    sum += score
    count++
    if (score < target) below++
  }
  return {target, count, average:count ? Math.round(Number((sum / count * 100).toFixed(9))) / 100 : null, below}
}

// Count only committed pages. Rounding cumulative counts avoids treating
// every one-question page as a separate 100% target.
function createRatio(target) {
  const pct = normalizeTarget(target)
  let committed = 0, generation = 0
  const quota = n => Math.round(n * pct / 100)
  return {
    plan(n) {
      if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('无效题数')
      const base = committed, ticket=++generation
      const correct = Array.from({length:n}, (_,i)=>quota(base+i+1)>quota(base+i))
      return {correct, commit(){
        if (ticket!==generation) return false
        generation++
        committed += n
        return true
      }}
    }
  }
}

// Only adjust unanswered, unambiguous controls with a valid alternative.
// AI guesses and already selected controls are excluded from the quota.
function planPage(ratio, choices, judgments) {
  const eligible = []
  for (const row of [...choices,...judgments]) {
    if (row.ai || row.chosen.length || row.keyIdx.length !== 1 ||
        row.max !== '1' || !Number.isSafeInteger(row.n) || row.n < 2 || !Number.isInteger(row.keyIdx[0]) || row.keyIdx[0]<0 || row.keyIdx[0] >= row.n) continue
    if(!Array.isArray(row.options)||row.options.length!==row.n)continue
    const key=row.keyIdx[0]
    let next=(key+1)%row.n
    if(row.ci!=null&&row.options[key]){
      while(next!==key&&row.options[next]===row.options[key])next=(next+1)%row.n
      if(next===key)continue
    }
    eligible.push({row,next})
  }
  const plan = ratio.plan(eligible.length)
  eligible.forEach(({row,next},i)=>{
    row.planned = plan.correct[i] ? row.keyIdx[0] : next
  })
  return plan
}

module.exports = {normalizeTarget, summarize, createRatio, planPage}
