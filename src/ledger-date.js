'use strict'
// Packaged Node may fall back to US dates when locale data is missing.
function normalize(value){
  if(typeof value!=='string')throw Error('Invalid ledger date')
  const iso=/^(\d{4})-(\d\d)-(\d\d)$/.exec(value)
  const us=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value)
  if(!iso&&!us)throw Error('Invalid ledger date')
  const date=iso?value:[us[3],us[1].padStart(2,'0'),us[2].padStart(2,'0')].join('-')
  if(new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Invalid ledger date')
  return date
}
function beijing(now=new Date()){
  return new Date(now.getTime()+8*3600000).toISOString().slice(0,10)
}
module.exports={normalize,beijing}
