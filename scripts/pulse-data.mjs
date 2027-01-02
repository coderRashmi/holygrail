import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'

export function read(path, fallback) {
  return existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) : fallback
}

export async function winners(home,run) {
  const {chromium}=await import('playwright-core')
  const context=await chromium.launchPersistentContext(join(home,'browser'),{
    headless:false,channel:process.env.PULSE_BROWSER || 'chrome'
  })
  try {
    const page=await context.newPage()
    console.log('Sign in to Dhanvantari in the new window if prompted.')
    const url='https://freedombits-staging.dhanvantari.workers.dev'
    await page.goto(url+'/#winner',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(origin=>location.origin===origin &&
      typeof buildGrowthPortfolio==='function' && typeof loaded!=='undefined' && loaded,
      url,{timeout:180000})
    if(new URL(page.url()).origin!==url) throw Error('Unexpected origin')
    const rows=await page.evaluate(()=>{
      if (rankMsg) throw Error(rankMsg)
      return buildGrowthPortfolio().map(r=>({ticker:r.ticker,company:r.company,symbol:chartSymbol(r)}))
    })
    return run?await run(page,rows):rows
  } finally { await context.close() }
}

export function marketSymbol(symbol) {
  if(!/^(NSE|BSE):[A-Z0-9_&.\-]+$/.test(symbol)) throw Error('Unmapped symbol')
  const [venue,code]=symbol.split(':')
  return code.replaceAll('_','-')+(venue==='BSE'?'.BO':'.NS')
}

export function monthlyBars(result,symbol) {
  if(result?.meta?.symbol!==symbol || result.meta.currency!=='INR')
    throw Error('Unexpected price series')
  const series={}
  result.timestamp.forEach((t,i)=>{
    const close=result.indicators.quote[0].close[i]
    if(!Number.isFinite(close)||close<=0) return
    const date=new Date(t*1000+19800000).toISOString().slice(0,10)
    const month=date.slice(0,7)
    if(!series[month]||series[month].date<date)
      series[month]={date,close:Math.round(close*100)/100}
  })
  return series
}

export async function prices(symbol,dir) {
  // Optional offline feed. Never fall back to an external service in offline mode.
  if(dir) return read(join(dir,encodeURIComponent(symbol)+'.json'),{})
  const url='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)
  const res=await fetch(url+'?range=10y&interval=1d',{signal:AbortSignal.timeout(25000)})
  if(!res.ok) throw Error('Price service HTTP '+res.status)
  return monthlyBars((await res.json()).chart.result?.[0],symbol)
}
