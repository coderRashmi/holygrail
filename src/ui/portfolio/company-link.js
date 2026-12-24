function companyLink(r){
 return '?company='+encodeURIComponent(r.key)+(location.hash==='#super20'?'&amp;from=super20':location.hash==='#dhanwantari'?'&amp;from=dhanwantari':location.hash==='#winner'?'&amp;from=winner':'')+'&amp;sector='+(routes[r.sector]||'')+'&amp;bucket='+encodeURIComponent(r.bucket||'')
}
