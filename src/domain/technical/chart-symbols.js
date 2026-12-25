// Preserve exchange identifiers separately from the normalized lookup keys.
function nseListingSymbol(value){
 return /^(?:(?:BSE|BSC|NSE)[.:])?NSE(?:\.BO)?$/i.test(String(value||'').trim())
}
function chartSymbol(row){
 const raw=String(row.tradingViewSymbol||row.symbol||row.ticker||'').trim().toUpperCase()
 if(nseListingSymbol(row.ticker)||nseListingSymbol(raw))return 'BSE:NSE'
 const code=raw.replace(/^(NSE|BSE):/,'').replace(/\.(NS|BO)$/,'')
 if(code==='ASMTEC')return 'BSE:ASMTEC'
 const aliases={BAJAJAUTO:'BAJAJ_AUTO',GVTD:'GVT&D',MM:'M&M',MMFIN:'M&MFIN',ELANTAS:'ELANTAS',500123:'ELANTAS',BSE:'BSE'}
 const market=/^(NSE|BSE):/.test(raw)?raw.split(':')[0]:/\.BO$/.test(raw)||row.bseOnly||String(row.exchange).toUpperCase()==='BSE'||/^\d{6}$/.test(code)?'BSE':'NSE'
 const symbol=Object.hasOwn(aliases,normalize(code))?aliases[normalize(code)]:code.replace(/-/g,'_')
 return /^[A-Z0-9_&.]+$/.test(symbol)?market+':'+symbol:''
}
function chartURL(row){
 const symbol=chartSymbol(row)
 return symbol?'https://www.tradingview.com/chart/?symbol='+encodeURIComponent(symbol):''
}
