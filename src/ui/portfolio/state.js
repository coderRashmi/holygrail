let selectionLock=null
function lockedRows(keys,rows){
 const byTicker=new Map(rows.map(r=>[r.ticker,r]))
 return keys.map(k=>byTicker.get(k)).filter(Boolean)
}
let rankReports={},savedRows=[],loaded=false,rankMsg='',opened=new Map(),rankRequest=0
const sectorIcons=['M3 8h18l-2-5H5L3 8v3q3 3 6 0 3 3 6 0 3 3 6 0V8M5 13v8h14v-8M10 21v-6h4v6','M3 21V4h4v9l7-5v5l7-5v13H3M7 17h1m4 0h1m4 0h1','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z','M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3','M2 9l10-6 10 6H2zm3 3v6m5-6v6m4-6v6m5-6v6M3 21h18']
const qMetrics=[['MACHINE /10',1],['Four Cylinders /10',0],[sparkTitle,3],['Business Rank /610',4]]
let sortKey=4,ascending=false,flat=false
const tileOrder=[0,1,4,2,3]
