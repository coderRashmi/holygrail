function saveNavState(){
 try{sessionStorage.setItem('tti-nav',JSON.stringify({hash:location.hash||'',cap:$('capFilter').value,sort:sortKey,asc:ascending,flat,scroll:scrollY}))}catch{}
}
window.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&a.href&&a.href.includes('company=')&&!start)saveNavState()})
function route(){
 if(start){loadCompany();return}
 let navScroll=0
 if(!location.hash){
  try{
   const nav=JSON.parse(sessionStorage.getItem('tti-nav')||'null')
   sessionStorage.removeItem('tti-nav')
   if(nav){
    if(nav.hash)history.replaceState(null,'',nav.hash)
    if(nav.cap)$('capFilter').value=nav.cap
    sortKey=nav.sort??4;ascending=nav.asc??false;flat=nav.flat??false
    navScroll=nav.scroll||0
   }
  }catch{}
 }else{try{sessionStorage.removeItem('tti-nav')}catch{}}
 $('rankingPage').hidden=false
 $('rankingPage').className=location.hash==='#super20'?'superPage':location.hash==='#dhanwantari'?'winnerPage dhanPage':['#winner','#winner/v2'].includes(location.hash)?'winnerPage':String(location.hash).startsWith('#qoq/')?'qoqPage':''
 if(location.hash==='#super20'||location.hash==='#business'){sortKey=4;ascending=false}
 $('lookup').value=''
 if(loaded&&location.hash==='#super20')getRanks()
 else if(loaded){showRanks();if(navScroll)requestAnimationFrame(()=>scrollTo(0,navScroll))}
 else if(typeof fetch==='function')getRanks()
}
try{opened=new Map(JSON.parse(sessionStorage.getItem('tti-open')||'[]'))}catch{}
const target=String(location.hash||'').split('/')[1]
if(target?.startsWith('b-')){
 try{opened.set(rankState().id+'|'+decodeURIComponent(target.slice(2)),true)}catch{}
}
function toggleSearch(){
 const bar=$('searchBar'),open=bar.hidden
 bar.hidden=!open;$('searchToggle').setAttribute('aria-expanded',String(!open))
 if(!open)$('lookup').focus()
 else{$('lookup').value='';showRanks()}
}
$('capFilter').onchange=showRanks
$('lookup').oninput=showRanks
$('lookup').onkeydown=e=>{if(e.key==='Enter')$('cards').querySelector('a.result')?.click();else if(e.key==='Escape')toggleSearch()}
$('sectorTabs').onclick=e=>{if(e.target.closest('a')&&$('lookup').value){$('lookup').value='';$('searchBar').hidden=true;$('searchToggle').setAttribute('aria-expanded','false');showRanks()}}
window.addEventListener('hashchange',route)
window.addEventListener('focus',()=>{if(!start&&loaded&&location.hash==='#super20')getRanks()})
route()
