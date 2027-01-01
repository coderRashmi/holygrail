// Percentage returns use matching completed sessions. Never round before comparing.
export function shift(month, delta) {
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) throw Error('Invalid month')
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m-1+delta, 1)).toISOString().slice(0,7)
}

export function decide(green, group, relative) {
  if (typeof green !== 'boolean' || !['ABC','XYZ'].includes(group) ||
      !Number.isFinite(relative)) throw Error('Incomplete observation')
  const baseline = group === 'ABC' ? (green ? 'Add' : 'Hold') : (green ? 'Hold' : 'Exit review')
  const changed = green && group === 'XYZ' && relative < 0
  return {baseline, revised: changed ? 'Exit review' : baseline, changed}
}

function ratio(stock, index, month) {
  const a = stock[month], b = index[month]
  if (!a || !b || a.date !== b.date || !a.date?.startsWith(month+'-') ||
      ![a.close,b.close].every(x => Number.isFinite(x) && x > 0))
    throw Error('Missing or unmatched close '+month)
  return [a.close,b.close]
}

export function returns(stock, index, from, to) {
  const [a,b] = ratio(stock,index,from), [c,d] = ratio(stock,index,to)
  const stockPct = 100*(c/a-1), niftyPct = 100*(d/b-1)
  // Price feed is quantised to paise. Cross multiply to preserve exact ties.
  const [w,x,y,z] = [a,b,c,d].map(v => BigInt(Math.round(v*100)))
  const spread = 100*Number(y*x-z*w)/Number(w*x)
  return {stockPct,niftyPct,spread}
}

// Same Wilder RSI group boundary as monthly.mjs. No fabricated X/Y/Z letter.
function estimate(stock, month) {
  let gain=0, loss=0
  let start=0
  while(start>-60 && stock[shift(month,start-1)]) start--
  if(start>-14) throw Error('Need 15 consecutive closes or verified letter')
  for (let i=start+1; i<=0; i++) {
    const a=stock[shift(month,i-1)]?.close, b=stock[shift(month,i)]?.close
    if (![a,b].every(v=>Number.isFinite(v)&&v>0)) throw Error('Invalid close for RSI')
    const carry=i<=start+14 ? 1 : 13/14
    gain=carry*gain+Math.max(b-a,0)/14
    loss=carry*loss+Math.max(a-b,0)/14
  }
  if (!gain && !loss) throw Error('Flat RSI')
  return 100*gain/(gain+loss)
}

export function evaluate(stock,index,month,letter) {
  const one=returns(stock,index,shift(month,-1),month)
  const year=returns(stock,index,shift(month,-12),month)
  if (letter!==undefined && (typeof letter!=='string'||!/^[ABCXYZ]$/.test(letter)))
    throw Error('Invalid verified letter')
  const rsi=letter ? null : estimate(stock,month)
  const group=letter ? ('ABC'.includes(letter) ? 'ABC':'XYZ') : (rsi>=55?'ABC':'XYZ')
  const green=year.spread>0
  return {one,year,green,group,letter,rsi,source:letter?'verified letter':'RSI estimate',
    ...decide(green,group,one.spread)}
}
