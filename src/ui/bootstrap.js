function route(){
 if(start){loadCompany();return}
 $('rankingPage').hidden=false
 $('rankingPage').className=location.hash==='#super20'?'superPage':location.hash==='#dhanwantari'?'winnerPage dhanPage':['#winner','#winner/v2'].includes(location.hash)?'winnerPage':''
 if(location.hash==='#super20'||location.hash==='#business'){sortKey=4;ascending=false}
 $('lookup').value=''
 if(loaded&&location.hash==='#super20')getRanks()
 else if(loaded)showRanks()
 else if(typeof fetch==='function')getRanks()
}
try{opened=new Map(JSON.parse(sessionStorage.getItem('tti-open')||'[]'))}catch{}
const target=String(location.hash||'').split('/')[1]
if(target?.startsWith('b-')){
 try{opened.set(rankState().id+'|'+decodeURIComponent(target.slice(2)),true)}catch{}
}
$('capFilter').onchange=showRanks
$('lookup').oninput=showRanks
$('lookup').onkeydown=e=>{if(e.key==='Enter')$('cards').querySelector('a.result')?.click()}
$('sectorTabs').onclick=e=>{if(e.target.closest('a')&&$('lookup').value){$('lookup').value='';showRanks()}}
window.addEventListener('hashchange',route)
window.addEventListener('focus',()=>{if(!start&&loaded&&location.hash==='#super20')getRanks()})
route()
