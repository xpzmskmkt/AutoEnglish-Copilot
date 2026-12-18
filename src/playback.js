'use strict'
const speeds = Object.freeze([0.5,0.75,1,1.25,1.5,1.75,2])
const normalize = value => speeds.includes(value) ? value : 1
function waitMs(seconds,rate){
  return Number.isFinite(seconds) && seconds>0 ? Math.ceil(seconds/normalize(rate)*1000)+30000 : 120000
}
module.exports={speeds,normalize,waitMs}
