function businessModel(key){
 if(pilotReports[key]?.format===standard){const v=pilotReports[key];return buildBusiness(v.business.map(x=>x[0]),v.business.map(x=>x[1]))}
 const [choices,notes,[performance,adx,up,down,holding,pledge],pledgeUrl,issuer]=businessData[key]
 const reasons=[...notes.slice(0,17),performance+'% one-year gain versus −0.49% for the Nifty 50.',notes[17],
 'Daily Wilder ADX (14) measured '+adx+' using 50 sessions.',
 'Over 20 sessions, average volume was '+up+'k shares on up days versus '+down+'k on down days.',
 'Promoters held '+holding+'% of equity at 30 September 2026.',pledge+'% of promoter shares were pledged in September 2026.']
 reasons[1]+=' The top four held 82.02% combined.'
 return buildBusiness(choices,reasons,pledgeUrl,issuer)
}
function buildBusiness(choices,reasons,pledgeUrl,issuer){
 const rows=businessRubric.map(([name,desc,options],i)=>{
 const [category,points]=options[choices[i]-1]
 return [name,desc,category,reasons[i],points,Math.max(...options.map(o=>o[1]))]
 })
 const sum=(items,i)=>items.reduce((n,r)=>n+r[i],0)
 const groups=['Sector','Fundamentals','Technicals','Promoter holding'].map((label,i)=>{
 const items=rows.slice([0,5,15,21][i],[5,15,21,23][i])
 return {label,items,points:sum(items,4),max:sum(items,5)}
 })
 return {groups,total:sum(rows,4),pledgeUrl,issuer}
}
