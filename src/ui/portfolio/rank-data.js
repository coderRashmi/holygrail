async function getRanks(){
 const id=++rankRequest
 rankMsg=loaded?'':'Loading companies…';showRanks()
 let pulse=null,actions={},weekly={},prefs={assignments:{},custom:[]},cursor='',core=[],all=[],skipped=0
 try{
 do{
 const res=await fetch('/rankings'+(cursor?'?cursor='+encodeURIComponent(cursor):''),{cache:'no-store'})
 if(!res.ok)throw Error()
 const data=await res.json();if(id!==rankRequest)return
 if(!cursor)pulse=data.pulse
 if(data.selection)selectionLock=data.selection;if(data.actions)actions=data.actions;if(data.reports)rankReports=data.reports;if(data.weekly)weekly=data.weekly;if(data.core)core=data.core; prefs=data.prefs||prefs;all.push(...data.rows);cursor=data.cursor;skipped+=data.skipped
 }while(cursor)
 if(pulse && typeof monthlySignals!=='undefined'){
  for(const key of Object.keys(monthlySignals))delete monthlySignals[key]
  Object.assign(monthlySignals,{nov2026:novSignals},pulse)
 }
 savedRows=attachActionOnly(attachRanks(applyWeekly(coreView(all,core,prefs),weekly,prefs),rankReports),actions).map(r=>{
 if(r.format===standard)return r
 if(!r.pending&&pilotKey(r)){
 const model=pilotModel(pilotKey(r))
 return {...r,businessRank:businessModel(pilotKey(r)).total,score:[model.f,model.m,null,r.spark?.counts[0]??model.live],coverage:[100,100,0,r.plugCoverage],common:[model.f,100,null,0]}
 }
 return r.pending?r:{...r,score:[r.score[0],machineScore(r.score[1]),r.score[2],r.plugCount],coverage:[...r.coverage.slice(0,3),r.plugCoverage]}});loaded=true
 rankMsg=skipped?'Some company records could not be loaded.':''
 }catch{
 if(id!==rankRequest)return
 rankMsg='Could not refresh your reviews. '+(loaded?'Showing the previous list.':'Check your sign-in and retry.')
 }
 const savedView=typeof history!=='undefined'&&history.state?.sparkReturn
 if(savedView&&savedView.hash===location.hash){
  ;({sortKey,ascending,flat,universeFlat}=savedView)
  $('capFilter').value=savedView.cap
  $('lookup').value=savedView.search
  history.replaceState({...history.state,sparkReturn:null},'')
  requestAnimationFrame(()=>window.scrollTo(0,savedView.y))
 }
 showRanks()
}
