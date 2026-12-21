const str=s=>typeof s==='string'?s.trim():'',num=(x,max=10)=>Number.isFinite(x)&&x>=0&&x<=max?x:null
const wavg=(values,w)=>{let sum=0,total=0;values.forEach((v,i)=>{if(Number.isFinite(v)){sum+=w[i]*v;total+=w[i]}});return {value:total?sum/total:null,coverage:total}}
const normalize=s=>str(s).toUpperCase().replace(/[^A-Z0-9]/g,'')
function prepare(raw,query){
 if(!raw||raw.demo||!str(raw.company||query))throw Error('Company required')
 let a=empty(),t=raw.research||{},date=s=>/^\d{4}-\d\d-\d\d$/.test(str(s))&&Number.isFinite(Date.parse(s))
 a.company=str(raw.company)||query;a.date=date(raw.date)?raw.date:day()
 a.sector=Object.keys(profiles).find(s=>normalize(s)===normalize(raw.sector))||'Unclassified'
 a.checks=checks.map((_,i)=>choices(i).includes(raw.checks?.[i])?raw.checks[i]:'Pending')
 a.notes=str(raw.notes);a.lookup=query;a.remote=true
 const cap=Number(String(t.cap??'').replace(/[,₹ ]/g,''))||null
 if(cap!==null&&cap<1000)throw Error('The company is too small to be considered in this framework.')
 const years=Array.isArray(t.years)?t.years.filter(Array.isArray).map(r=>Array.from({length:5},(_,i)=>str(String(r[i]??'')))):[]
 a.research={ticker:str(t.ticker),exchange:str(t.exchange||raw.exchange),tradingViewSymbol:str(t.tradingViewSymbol||raw.tradingViewSymbol),bseOnly:t.bseOnly===true||raw.bseOnly===true,scope:str(t.scope),cap,quoteDate:str(t.quoteDate),screener:str(t.screener),issuer:str(t.issuer),years,returns:str(t.returns),gaps:str(t.gaps),complete:t.complete===true}
 a.target=/TVSMOTOR/.test(normalize(a.company+query+a.research.ticker))?10:cap&&cap<5000?3:5
 a.complete=!!(cap&&date(t.quoteDate)&&t.quoteDate<=a.date&&/^https:\/\/(www\.)?screener\.in\/company\//i.test(t.screener)&&/^https:\/\//.test(t.issuer)&&years.some(y=>/^https:\/\//.test(y[1]))&&a.research.returns&&a.research.complete&&a.notes)
 a.quality=codes.map((c,i)=>{let row=raw.quality?.[i]||[],v=num(row[0],5);return [v>=1&&str(row[1])?v:null,str(row[1])]})
 for(let key of ['current','forward']){
 a[key]=dims.map((_,i)=>{let arr=raw[key]?.[i];return Array.isArray(arr)?Array.from({length:4},(_,k)=>num(arr[k])):num(arr)})
 }
 a.proof=dims.map((_,i)=>str(raw.proof?.[i]))
 a.signals=signals.map(([c])=>{
 let r=Array.isArray(raw.signals)?raw.signals.find(x=>normalize(x?.[0])===c):null
 let e=str(r?.[3]),s=Object.keys(status).find(x=>normalize(x)===normalize(r?.[1]))
 if(normalize(r?.[1])==='BOTH')s='Watch'
 if(!s||!e||e==='-')s='Unverified'
 return [c,s,str(r?.[2]),e]})
 let v=raw.valuation||{}
 a.valuation={price:num(v.price,1e10),date:str(v.date),targets:[0,1,2].map(i=>num(v.targets?.[i],1e10)),basis:[0,1,2].map(i=>str(v.basis?.[i]))}
 return a
}
function calc(a){
 const quality=wavg(a.quality.map(([v])=>v==null?null:v*20),weights)
 function engine(k){
 let w=profiles[a.sector],parts=a[k].map((v,i)=>!a.proof[i]?{value:null,coverage:0}:Array.isArray(v)?wavg(v,[35,25,25,15]):{value:v,coverage:0})
 return {parts,value:w?wavg(parts.map(p=>p.value),w).value:null,coverage:w?parts.reduce((v,p,i)=>v+p.coverage*w[i]/100,0):0}}
 let now=engine('current'),next=engine('forward'),best=new Map(),live=new Set(),bad=new Set(),emerging=new Set()
 let rows=a.signals.map(([c,s,id,e],i)=>{
 let p=status[s][0],k=str(id).toLowerCase()
 if(p&&k&&k!=='-'){
 if(p>=2)live.add(k)
 if(p===1)emerging.add(k)
 if(p<0)bad.add(k)
 let u=Math.sign(p)+k
 if(!best.has(u)||Math.abs(p)>Math.abs(best.get(u).p))best.set(u,{i,p})}
 return {c,s,id,e,p,i}})
 for(let k of live)emerging.delete(k)
 let net=0;for(let {i,p} of best.values()){rows[i].credit=p;net+=p}
 let applicable=rows.filter(r=>r.s!=='N/A'),rated=applicable.filter(r=>r.s!=='Unverified').length
 const v=a.valuation,returns=v.targets.map((p,i)=>v.price>0&&p!==null&&v.basis[i]?(Math.pow(p/v.price,.2)-1)*100:null)
 const passed=n=>n!==null&&n>=24-1e-8
 let hurdle=passed(returns[1])?'Base clears 24%':passed(returns[2])?'Bull clears 24%':returns.includes(null)?'Valuation incomplete':'Below 24% in all cases'
 let verdict='Watchlist',reason='Review remaining checks'
 let lacking=checks.filter((_,i)=>a.checks[i]!==choices(i)[1])
 if(a.checks[0]==='Block'||a.checks[1]==='Fail'){verdict='Avoid';reason='Critical risk or business quality check failed'}
 else if(!a.complete||!quality.coverage||now.value===null){verdict='Provisional';reason='Available results shown. Missing evidence limits entry clearance.'}
 else if(!passed(returns[1]))reason=hurdle+' · Base case required for entry'
 else if(now.value<7||now.parts.some((p,i)=>p.value===null||p.value<[6,5,5,isL(a.sector)?7:6][i]))reason='Current RISE or a cylinder is below its entry floor'
 else if(quality.coverage<100||now.coverage<80||!applicable.length||rated/applicable.length<.8||!v.date)reason='More evidence needed for entry'
 else if(live.size<3||net<=0)reason='Needs three independent live drivers and positive momentum'
 else if(lacking.length)reason='Review '+lacking.join(', ')
 else {verdict='Entry candidate';reason='All entry checks passed'}
 return {quality,now,next,rows,net,live:live.size,bad:bad.size,emerging:emerging.size,rated,count:applicable.length,returns,hurdle,verdict,reason}
}

// Existing assessments store legacy identifiers, including a different M1-M3.
const machineMap=[["M1","The Rulebook Rewrite","F1"],["M2","Sell the Shovels","F2"],["M3","Kirana to Barcode","F3"],["A1","High Ground","D1"],["A2","Queue at the Gate","D2"],["A3","The Closed Door","D3"],["C1","Territory Capture","EM1"],["C2","The Survivor's Feast","EM2"],["C3","Small Fish, Big Pond","EM3"],["H1","The Flywheel","R1"],["H2","Invisible Capex","R2"],["H3","Asset Light Shift","R3"],["I1","Debt Detox","O1"],["I2","Cash Unlocked","O2"],["I3","New Captain","O3"],["N1","Product Mix Change","M1"],["N2","The New Door","M2"],["N3","New Train, Same Track","M3"],["E1","The Switch Flips","EX1"],["E2","Higher Gear","EX2"],["E3","Orders to Earnings","EX3"]]
const plugNames=['Live','Adverse','Watch','Neutral']
const plugGroup={'Strongly live':'Live',Live:'Live',Emerging:'Watch',Watch:'Watch',Inactive:'Neutral',Expired:'Neutral',Unverified:'Neutral',Neutral:'Neutral',Adverse:'Adverse','Severely adverse':'Adverse'}
const machineScore=v=>Number.isFinite(v)?v/10:null
function machineView(x){
 const rows=machineMap.map(([c,title,key])=>({...x.rows.find(r=>r.c===key),c,title}))
 const applicable=rows.filter(r=>r.s!=='N/A')
 const rated=applicable.filter(r=>r.s!=='Unverified').length
 return {...x,rows,rated,count:applicable.length}
}
