function stageMark(custom){
 return custom?'<sup title="User-defined stage and duration" aria-label="User-defined stage and duration">*</sup>':''
}
function technicalTile(key){
 const v=weeklySnapshots[key]
 if(!v)return ''
 return '<div class="snapshot"><strong>'+esc(v.stage)+stageMark(v.manual)+' · '+esc(stageNames[v.stage])+'</strong><div>'+v.weeks+(v.weeks===1?' week':' weeks')+' in stage'+'</div><div>Long-term · '+esc(v.trend)+'</div></div>'
}
function displayDate(value){
 if(!value)return ''
 const date=new Date(/^\d{4}-/.test(value)?value+'T00:00:00Z':value+' UTC')
 return Number.isFinite(date.getTime())?date.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):''
}
