import {reviewClock} from '../domain/technical/core-monthly.mjs'
import {initialBooks,change,totals,review,limits} from '../domain/portfolio/core-book.mjs'
export async function portfolioRequest(request,store,owner,now=Date.now()){
 const fail=(message,status=400)=>Response.json({message},{status})
 if(!/^[1-9]\d{0,19}$/.test(String(owner)))return fail('Owner required',403)
 const key='portfolio-books/'+owner+'/v2.json',clock=reviewClock(now)
 const row=await store.get(key)
 // A single authenticated legacy owner. Never import that book into a second account.
 let legacy
 if(!row){
  const source=await store.get('core-tranches/owner/v1.json')
  if(source){
   const marker='portfolio-books/legacy-owner.json'
   const bound=await store.get(marker)
   if(!bound)await store.put(marker,JSON.stringify({owner:String(owner)}),{onlyIf:{etagDoesNotMatch:'*'}})
   if((await (bound||await store.get(marker)).json()).owner===String(owner))legacy=source
  }
 }
 const book=row?await row.json():initialBooks(legacy?await legacy.json():{})
 const pulse=await store.get('pulse/owner/'+clock.key+'.json')
 const document=pulse?await pulse.json():null
 const signals=document?.month===clock.key&&['Dhanvantari 1.0','pulse-2'].includes(document.model)?document.signals:{}
 let revision=row?.etag??null
 if(request.method!=='GET'){
  if(request.method!=='POST'||request.headers.get('origin')!==new URL(request.url).origin||!request.headers.get('content-type')?.startsWith('application/json'))return fail('Same origin required',403)
  const body=await request.text()
  if(body.length>8192)return fail('Batch too large')
  let input
  try{input=JSON.parse(body)}catch{return fail('Invalid request')}
  if(input?.revision!==revision||input?.cycle!==clock.cycle)return fail('Saved data changed. Reload before editing.',409)
  try{change(book,input,clock,signals,new Date(now).toISOString())}catch(e){return fail(e.message)}
  const saved=await store.put(key,JSON.stringify(book),{onlyIf:row?{etagMatches:revision}:{etagDoesNotMatch:'*'}})
  if(!saved)return fail('Another edit was saved. Reload first.',409)
  revision=saved.etag
 }
 const p=book.portfolios.find(x=>x.id===book.selected),stats=totals(p)
 const rows=Object.keys(p.holdings).map(ticker=>({ticker,...review(p,ticker,clock,signals,stats)}))
 return Response.json({clock,revision,limits,selected:p.id,portfolios:book.portfolios.map(({id,name,capital})=>({id,name,capital})),stats,rows,
  tracked:[...new Set(book.portfolios.flatMap(x=>Object.keys(x.holdings)))],history:p.history.slice().reverse()})
}
