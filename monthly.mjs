// Chronological consecutive split/bonus-adjusted closes ending November 2026.
// Source per symbol: https://stockexact.com/stocks/{symbol}/share-price-history
export function november(closes){
 const n=closes.length,close=closes.at(-1),prior=closes.at(-13)
 if(closes.some(v=>!Number.isFinite(v)||v<=0))throw Error('Invalid close')
 if(n<15)return {n,close,status:'Pending'}
 let gain=0,loss=0
 for(let i=1;i<n;i++){
  const delta=closes[i]-closes[i-1]
  const carry=i<=14?1:13/14
  gain=carry*gain+Math.max(delta,0)/14
  loss=carry*loss+Math.max(-delta,0)/14
 }
 if(!gain&&!loss)return {n,close,status:'Pending'}
 const rsi=100*gain/(gain+loss),rs=(close/prior)/(26150.55/26202.95)-1
 return {n,close,prior,rsi,rs,status:rsi>=55&&rs>0?'Add':rsi<55&&rs<=0?'Exit':'Hold'}
}
