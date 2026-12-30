import {fe,fn,ftable,fcDoc} from './fire-coverage.mjs'
import {gearIcons,gearLegend,gearLabels} from './gear-icons.mjs'
import {gearModel,reverseLabels,milestoneLabels} from '../domain/intelligence/fire-gears.mjs'

function gearSource(url,label){
 return /^https:\/\//.test(url)?'<a href="'+fe(url)+'" rel="noreferrer">'+fe(label)+'</a>':''
}
function gearBadge(m){
 return '<span style="display:inline-flex;vertical-align:middle;align-items:center;background:white;color:#142e49;border-radius:9px;padding:4px 9px">'+gearIcons[m.gear]+' '+m.gear+'</span>'
}
export function gearReport(series){
 const list=Object.values(series).map(s=>s[0]).sort((a,b)=>a.x.ticker.localeCompare(b.x.ticker))
 return fcDoc('FIRE · Winner Portfolio',list.length+' companies · '+list.filter(m=>m.total!==null).length+' scored · '+gearModel,gearLegend+'<article><p>Each component is worth 5 points. Open a company for the calculation and evidence.</p>'+
 ftable(['Company','Gear','Return','Incremental','Productivity','FIRE / 15','Quarter','Explanation'],list.map(m=>['<a href="/fire/'+fe(m.x.ticker)+'">'+fe(m.x.ticker)+'</a>',gearBadge(m),...m.scores.map(fn),fn(m.total),fe(m.move),fe(m.reason)]))+'</article>',list[0].x.period)
}
export function gearPage(series){
 const m=series[0],x=m.x,bank=x.lens==='bank',industrial=x.lens==='industrial'
 const last=m.rows.at(-1),first=m.rows.at(-4),open=m.rows.at(-4-m.lag),close=m.rows.at(-1-m.lag)
 const rate=bank?'ROE':'ROIC',profit=bank?'PAT':'NOPAT'
 const card=(title,body)=>'<article><h2>'+fe(title)+'</h2>'+body+'</article>'
 const p=v=>'<p>'+fe(v)+'</p>'
 const pts=j=>fn(m.scores[j])+'/5'
 const review=(labels,checks)=>ftable(['Test','Status','Evidence'],labels.map((label,j)=>{
  const v=checks?.[j]
  return [label,v?.pass==null?'Unverified':v.pass?'Yes':'No',v?fe(v.note)+' '+gearSource(v.source,'Source'):'—']
 }))
 const summary=gearBadge(m)+' '+fe(gearLabels[m.gear])+' · '+(m.total===null?'Score pending':m.total+'/15')+' · '+fe(m.move)
 const intro=card(x.name||x.ticker,p(m.reason)+p(x.lens+' · '+x.basis+' · ₹ crore · '+gearModel+' · '+(x.windowEnd?'rolling years through '+x.windowEnd:'annual data through FY'+x.fy)+' · reviewed '+(x.reviewed||'—'))+[x.url,...(x.sources||[])].map((url,j)=>gearSource(url,j?'Disclosure '+j:'Financial inputs')).join(' · ')+p(x.caveat||''))
 const r=card('R · '+rate+' · '+pts(0),p(profit+' / average capital = '+fn(last.profit)+' / '+fn(last.avg)+' = '+fn(last.ret)+'%')+
 p(bank?'Equity = share capital + reserves. Average equity uses opening and closing balances. Bank bands are provisional.':'NOPAT = (operating profit − depreciation) × (1 − tax % / 100). Capital = fixed assets + CWIP + inventory + receivables − trade payables.')+
 (bank?'':p('NOPAT margin × capital turnover = '+fn(last.margin)+'% × '+fn(last.turn)+'×. ROIC excluding CWIP = '+fn(last.operating)+'%.')))
 const i=card('I · Incremental '+rate+' · '+pts(1),p('Change in '+profit+' FY'+first?.year+'–'+last.year+' / change in capital FY'+open?.year+'–'+close?.year+' = '+fn(m.dp)+' / '+fn(m.dk)+' = '+fn(m.roiic)+'%.')+
 p('Capital lag · '+m.lag+' year(s). '+(x.lagNote||'Standard historical comparison. No project-specific commissioning date assumed.'))+
 (bank?'':p('Extra sales ₹'+fn(m.ds)+' Cr. Sales per additional ₹1 of capital = '+fn(m.throughput)+'. Incremental NOPAT margin = '+fn(m.margin)+'%.'))+
 p('Capital increases of 5% or less, including capital releases, require review. A small capital base can amplify returns.'))
 const f=card('F · Productive growth · '+pts(2),p(m.milestones?'One point per verified milestone met, minimum one.':(industrial?'Project evidence incomplete. Using the historical trend. ':'')+'A productive year requires higher '+profit+' and stable or higher '+rate+'. '+fn(m.years)+' of three years qualify. One, two or three years earn 3, 4 or 5. None earns 2, or 1 if both measures declined over the period.')+
 (industrial?review(milestoneLabels,x.milestones):''))
 const e=card('E · Unit economics · diagnostic',bank?ftable(['Period','PAT','Gross NPA %','Net NPA %','EPS ₹'],(x.metrics||[]).map((row,j)=>[fe(x.period.slice(0,7).replace(/^\d{4}/,String(+x.period.slice(0,4)-1+j))),...row.map(fn)])):
 p(x.unit||'Comparable unit count unavailable')+p(x.note||'')+ftable(['Period','Units','Sales','EBITDA','₹ EBITDA / unit'],[x.prev,x.now].map((a,j)=>[fe((x.window||'Q'+([4,1,2,3][Math.floor((+x.period.slice(5,7)-1)/3)]))+' FY'+(+x.period.slice(0,4)+(+x.period.slice(5,7)>3?1:0)-1+j)),...[0,1,2].map(k=>fn(a?.[k])),fn(m.units[j])])))
 const data=card('Calculation inputs',ftable([x.windowEnd?'Year ending '+x.windowEnd.slice(5):'FY',...(bank?['PAT','Share capital','Reserves']:['Sales','EBITDA','D&A','Tax %','Fixed assets','CWIP','Cycle d','Inventory','Receivables','Payables','NOPAT']),'Capital','Average',rate+' %','Productive'],m.rows.map(a=>[a.year,...a.v.map(fn),...(bank?[]:[fn(a.profit)]),fn(a.capital),fn(a.avg),fn(a.ret),a.good==null?'—':a.good?'Yes':'No'])))
 const reverse=card('Reverse · '+(m.reverse?'confirmed':'unconfirmed'),p('Underlying gear '+m.base+'. All six checks require documented evidence, including at least four comparable quarters after ramp-up. Ordinary gear declines retain their number.')+review(reverseLabels,x.reverse))
 const history=card('Quarterly history',ftable(['Period','Gear','Score','Movement','Reason'],series.map(a=>[fe(a.x.period),a.gear,fn(a.total),fe(a.move),fe(a.reason)])))
 const rules=card('Scoring rules',p('R and I start at 1 and gain one point at each threshold of 10%, 15%, 20% and 30%. E carries no points. G1 3–5 · G2 6–8 · G3 9–10 · G4 11–12 · G5 13–15. G4 requires every rating ≥3 and G5 requires ≥4. Missing core ratings give N. Scores describe historical performance.'))
 return fcDoc(x.ticker+' · FIRE',summary,intro+gearLegend+'<section>'+r+i+f+e+'</section>'+data+reverse+history+rules,x.period)
}
