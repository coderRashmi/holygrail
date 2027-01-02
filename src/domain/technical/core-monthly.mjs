import {shift,decide,returns} from './pulse-trial.mjs'
export const model='Dhanvantari 1.0'
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export function reviewClock(ms=Date.now()){
 const date=new Date(ms+19800000).toISOString().slice(0,10)
 const cycle=date.slice(0,7),closed=shift(cycle,-1)
 const name=m=>months[Number(m.slice(5))-1]
 return {cycle,date,closed,label:name(cycle),key:name(closed).toLowerCase()+closed.slice(0,4),open:Number(date.slice(-2))<=7}
}
export function action(status,count,used,open){
 if(status==='Exit')return 'EXIT'
 if(!['Hold','Add'].includes(status))return ''
 if(count===4)return 'HOLD FULL'
 if(status==='Hold'||used||!open)return 'HOLD'
 return count?'ADD':'BUY'
}
// Dhanvantari 1.0 monthly defaults. Wilder smoothing starts with the SMA.
export function reading(stock,index,month){
 const one=returns(stock,index,shift(month,-1),month)
 const year=returns(stock,index,shift(month,-12),month)
 const keys=Object.keys(stock).filter(m=>m<=month).sort()
 if(keys.length<15||keys.some((m,i)=>m!==shift(month,i+1-keys.length)))throw Error('Incomplete monthly series')
 const bars=keys.map(k=>stock[k])
 let gain=0,loss=0,atr=0,up=true,stop,max=-Infinity,min=Infinity
 let below,sar,extreme,accel=.02
 const rsis=[]
 for(const [i,{high:h,low:l,close:c}] of bars.entries()){
  if(![h,l,c].every(x=>Number.isFinite(x)&&x>0)||h<c||l>c)throw Error('Missing high, low or close')
  const prev=bars[i-1],p=prev?.close??c
  const tr=Math.max(h-l,Math.abs(h-p),Math.abs(l-p))
  atr=i<20?atr+tr/20:(19*atr+tr)/20
  const distance=i<19?tr:atr*2.5
  max=Math.max(max,c);min=Math.min(min,c)
  stop=up?Math.max(stop??c-distance,max-distance):Math.min(stop??c+distance,min+distance)
  if(up!==(c>=stop)){up=!up;max=min=c;stop=c+(up?-distance:distance)}
  if(!i)continue
  const carry=i<=14?1:13/14
  gain=carry*gain+Math.max(0,c-p)/14
  loss=carry*loss+Math.max(0,p-c)/14
  if(i>=14&&gain+loss>0)rsis.push(100*gain/(gain+loss))
  if(i===1){below=c>p;sar=below?prev.low:prev.high;extreme=below?h:l}
  sar+=accel*(extreme-sar)
  if(below?sar>l:sar<h){
   sar=below?Math.max(h,extreme):Math.min(l,extreme)
   below=!below;extreme=below?h:l;accel=.02
  }else if(i>1&&(below?h>extreme:l<extreme)){
   extreme=below?h:l;accel=Math.min(.2,accel+.02)
  }
  for(const b of bars.slice(Math.max(0,i-2),i))sar=below?Math.min(sar,b.low):Math.max(sar,b.high)
 }
 if(!rsis.length)throw Error('No RSI')
 const rsi=rsis.at(-1),rising=rsis.length>=14&&rsi>=rsis.slice(-14).reduce((a,b)=>a+b)/14
 const c=bars.at(-1).close
 const letter=rsi<55?'XYZ'[Number(c<sar)+Number(c<stop)]:rsi<(rising?60:65)?'A':rsi<=(rising?70:74)?'B':'C'
 const green=year.spread>0
 const {revised}=decide(green,rsi>=55?'ABC':'XYZ',one.spread)
 return {close:c,letter,green,rsi,sar,stop,one,year,status:revised==='Exit review'?'Exit':revised,asOf:stock[month].date,bars:keys.length}
}
