// winner.js — single consolidated Winner Portfolio per PM spec 8003417191
// Classification is computed server-side (rankings.js). Each row carries r.intel{} with
// winnerPortfolioEligible, ips, machineScore, cylinderScore. rankByIPS, snapshot, capOf,
// sectors, companyLink, esc, momentumBar, normalize: bundle globals.

function shortSector(s) {
 if (!s) return '—'
 if (/^Consumption/.test(s)) return 'Cons.'
 if (/^Industrial/.test(s)) return 'Ind.'
 if (/^Healthcare/.test(s)) return 'Health.'
 if (/^Technolog/.test(s)) return 'Tech.'
 if (/^Financial/.test(s)) return 'Fin.'
 return s.slice(0, 7)
}

// Compatibility shim: monthly-view.js dhanRows calls winnerSelection(rows).ranked
// selectWinners, selectionLock, lockedRows are from selection-engine.mjs and state.js (bundle scope)
function winnerSelection(rows) {
 return selectWinners(rows, {capOf, snapshot, sectors, selectionLock, lockedRows})
}

// Module-level sort state
let winnerSort = { col: 'ipr', dir: 'asc' }

function sortWinner(col) {
 if (winnerSort.col === col) {
  winnerSort.dir = winnerSort.dir === 'asc' ? 'desc' : 'asc'
 } else {
  winnerSort = { col, dir: 'asc' }
 }
 showRanks()
}

function buildGrowthPortfolio() {
 const result = []
 for (const r of savedRows) {
  const intel = r.intel || {}
  if (!intel.winnerPortfolioEligible) continue
  result.push({
   ...r,
   ticker: (r.research && r.research.ticker) || r.ticker || '',
   company: r.company || r.ticker || '',
   sectorName: sectors[r.sector] || '',
   cap: capOf(r),
   stage: snapshot(r)?.stage || null,
   machine: intel.machineScore,
   four: intel.cylinderScore,
   ips: intel.ips,
  })
 }
 return rankByIPS(result)
}

function applyWinnerSort(rows, { col, dir }) {
 const mult = dir === 'asc' ? 1 : -1
 const capOrder = { Large: 0, Mid: 1, Small: 2 }
 const pulseOrder = { Add: 0, Hold: 1, Exit: 2 }
 return [...rows].sort((a, b) => {
  let av, bv
  if (col === 'ipr') { av = a.ipr; bv = b.ipr }
  else if (col === 'company') { av = a.company; bv = b.company }
  else if (col === 'sector') { av = a.sectorName; bv = b.sectorName }
  else if (col === 'cap') {
   av = a.cap != null ? (capOrder[a.cap] ?? null) : null
   bv = b.cap != null ? (capOrder[b.cap] ?? null) : null
  }
  else if (col === 'bq') { av = a.machine; bv = b.machine }
  else if (col === 'bp') { av = a.four; bv = b.four }
  else if (col === 'catalysts') { av = a.spark?.counts?.[0] ?? null; bv = b.spark?.counts?.[0] ?? null }
  else if (col === 'battr') { av = a.businessRank; bv = b.businessRank }
  else if (col === 'pulse') {
   const months = _winnerRollingMonths()
   const latestKey = months[months.length - 1].key
   const sa = _getMonthSig(latestKey, a.ticker)?.status
   const sb = _getMonthSig(latestKey, b.ticker)?.status
   av = sa != null && sa !== 'Pending' ? (pulseOrder[sa] ?? null) : null
   bv = sb != null && sb !== 'Pending' ? (pulseOrder[sb] ?? null) : null
  }
  // nulls last regardless of direction; both-null is stable
  if (av === null || av === undefined) { if (bv === null || bv === undefined) return 0; return 1 }
  if (bv === null || bv === undefined) return -1
  const primary = typeof av === 'string' ? mult * av.localeCompare(bv) : mult * (av - bv)
  if (primary !== 0) return primary
  return (a.ipr ?? Infinity) - (b.ipr ?? Infinity)
 })
}

function _winnerRollingMonths() {
 // Asia/Kolkata = UTC+5:30, derive rolling 3 months chronologically
 const now = new Date()
 const kolStr = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })
 const kolNow = new Date(kolStr)
 const months = []
 for (let i = 2; i >= 0; i--) {
  const y = kolNow.getFullYear()
  const d = new Date(y, kolNow.getMonth() - i, 1)
  const mon = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'][d.getMonth()]
  const yr = d.getFullYear()
  const key = mon + yr  // e.g. 'nov2026', 'oct2026', 'dec2026'
  const label = mon.charAt(0).toUpperCase() + mon.slice(1) // e.g. 'Nov'
  months.push({ key, label, year: yr, month: d.getMonth() })
 }
 return months
}

function _getMonthSig(monthKey, ticker) {
 // Looks up the signal for a ticker in a named monthly signals global.
 // Currently novSignals exists (Nov 2026). Future months follow the same naming pattern.
 // e.g. monthKey='nov2026' → looks for novSignals global
 let signals = null
 if (monthKey === 'nov2026' && typeof novSignals !== 'undefined') signals = novSignals
 // Forward compatibility: when compose.mjs adds oct2026Signals, dec2026Signals etc,
 // add matching conditions here. The monthlySignals registry approach is preferred
 // once multiple months exist.
 return signals ? signals[ticker] || null : null
}

function pulseCell(r) {
 const ticker = r.ticker
 const months = _winnerRollingMonths()
 const dotColors = { Add: 'green', Hold: 'blue', Exit: 'red' }
 const weekly = typeof snapshot === 'function' ? snapshot(r) : null
 const weeksLine = weekly?.weeks != null ? ' · ' + weekly.weeks + ' wks S2' + (weekly.manual ? ' (manual)' : '') : ''

 // Each month: individual dot button (if signal) or blank span
 const dots = months.map(m => {
  const sig = _getMonthSig(m.key, ticker)
  if (!sig || !sig.status || sig.status === 'Pending') {
   return '<span class="pDot blank" title="' + m.label + '"></span>'
  }
  const cls = dotColors[sig.status] || 'grey'
  return '<button class="pDot ' + cls + '" data-month="' + m.key + '" onclick="togglePulse(this)" aria-label="' + esc(ticker) + ' ' + m.label + ' · ' + esc(sig.status) + '" aria-expanded="false"></button>'
 }).join('')

 // Per-month detail panels (one per valid signal)
 const panels = months.map(m => {
  const sig = _getMonthSig(m.key, ticker)
  if (!sig || !sig.status || sig.status === 'Pending') return ''
  const info = sig.close
   ? '<p>₹' + sig.close.toFixed(2) + ' vs ₹' + (sig.prior ? sig.prior.toFixed(2) : '—') + ' · RSI ' + (sig.rsi ? sig.rsi.toFixed(1) : '—') + ' · RS ' + (sig.rs != null ? (100 * sig.rs).toFixed(1) + '%' : '—') + ' · ' + sig.n + ' closes' + weeksLine + '</p>'
   : ''
  const counter = sig.status === 'Exit' && r.stage === 'S2' ? '<p><small>Counter-thesis: Exit signal conflicts with Stage 2 position. Verify chart before acting.</small></p>' : ''
  return '<div class="dhDetail" data-month="' + m.key + '" hidden><b>' + m.label + ' ' + m.year + ' · ' + esc(ticker) + '</b>' + info + counter + '<a href="' + companyLink(r) + '">Company research →</a></div>'
 }).join('')

 return '<td class="pulse"><div class="pDots">' + dots + '</div>' + panels + '</td>'
}

function renderWinners(visible, q) {
 $('pageTitle').textContent = 'Winner Portfolio'
 $('modes').innerHTML = '<a href="#business">Portfolio Universe</a>'
 if (!loaded) { $('cards').innerHTML = ''; return }

 const growthRows = buildGrowthPortfolio()
 const eligible = growthRows.filter(r => r.ipr !== null).length
 $('selection').textContent = eligible + ' companies eligible · Stage 2 · ranked by IPS'

 const cols = [
  { key: 'ipr', label: 'IPR' },
  { key: 'company', label: 'Company' },
  { key: 'sector', label: 'Sector' },
  { key: 'cap', label: 'Market Cap' },
  { key: 'bq', label: 'Business Quality', sub: 'MACHINE' },
  { key: 'bp', label: 'Business Performance', sub: 'Four Cylinders' },
  { key: 'catalysts', label: 'Growth Catalysts', sub: 'Spark Plugs' },
  { key: 'battr', label: 'Business Attractiveness', sub: 'Business Rank' },
  { key: 'pulse', label: 'Pulse' },
 ]

 const headers = cols.map(c => {
  const active = winnerSort.col === c.key
  const arrow = active ? (winnerSort.dir === 'asc' ? ' ↑' : ' ↓') : ''
  if (c.sub) {
   return '<th onclick="sortWinner(\'' + c.key + '\')" style="cursor:pointer"><strong>' + c.label + '</strong><span class="method">/ ' + c.sub + arrow + '</span></th>'
  }
  if (c.key === 'pulse') {
   const pMonths = _winnerRollingMonths()
   const hdrLbls = pMonths.map(m => '<span class="pHdrLbl">' + m.label + '</span>').join('')
   return '<th onclick="sortWinner(\'pulse\')" style="cursor:pointer">Pulse' + (active ? arrow : '') + '<div class="pHdrLbls">' + hdrLbls + '</div></th>'
  }
  return '<th onclick="sortWinner(\'' + c.key + '\')" style="cursor:pointer">' + c.label + arrow + '</th>'
 }).join('')

 const filtered = applyWinnerSort(
  growthRows.filter(r => visible(r) && (!q || [r.company, r.ticker].some(s => normalize(s || '').includes(q)))),
  winnerSort,
 )

 const rows = filtered.map(r => {
  const iprCell = r.ipr !== null ? '<td>' + r.ipr + '</td>' : '<td class="missing">—</td>'
  const companyCell = '<td><a href="' + companyLink(r) + '" title="' + esc(r.company) + '">' + esc(r.ticker) + '</a></td>'
  const sectorCell = '<td class="wSector" title="' + esc(r.sectorName || '') + '">' + shortSector(r.sectorName) + '<small>' + esc(r.bucket || '') + '</small></td>'
  const capCell = '<td>' + esc(r.cap || '—') + '</td>'
  const bqCell = r.machine !== null && Number.isFinite(r.machine) ? '<td>' + r.machine.toFixed(1) + '</td>' : '<td class="missing">—</td>'
  const bpCell = r.four !== null && Number.isFinite(r.four) ? '<td>' + r.four.toFixed(1) + '</td>' : '<td class="missing">—</td>'
  const catalystsCell = '<td>' + (r.spark ? momentumBar(r.company, r.spark) : '—') + '</td>'
  const bRankLink = '#rank/' + encodeURIComponent(r.ticker)
  const battrCell = r.businessRank != null ? '<td><a href="' + bRankLink + '">' + r.businessRank + '</a></td>' : '<td class="missing">—</td>'
  const pulseCol = pulseCell(r)
  return '<tr>' + iprCell + companyCell + sectorCell + capCell + bqCell + bpCell + catalystsCell + battrCell + pulseCol + '</tr>'
 }).join('')

 const info = '<details class="winRules"><summary><small>ⓘ About this portfolio</small></summary><p>Eligible companies meet Business Quality (MACHINE ≥ 6) and Business Performance (Four Cylinders ≥ 6) thresholds with confirmed Stage 2. Companies are ranked by investment priority (IPR = relative rank). Business Attractiveness reflects the Business Rank score out of 610. Pulse is the monthly technical signal — Add (green), Hold (blue), Exit (red).</p></details>'

 const emptyRow = filtered.length === 0
  ? '<tr><td colspan="9" style="text-align:center;padding:16px">' + (growthRows.length ? 'No matches.' : 'No eligible companies in this period.') + '</td></tr>'
  : ''
 const colgroup = '<colgroup><col style="width:5%"><col style="width:13%"><col style="width:10%"><col style="width:8%"><col style="width:12%"><col style="width:12%"><col style="width:13%"><col style="width:12%"><col style="width:15%"></colgroup>'
 $('cards').innerHTML = info + '<section class="winGrid"><header><h3>Winner Portfolio <span>' + eligible + '</span></h3></header>' +
  '<div tabindex="0"><table>' + colgroup + '<thead><tr>' + headers + '</tr></thead><tbody>' + rows + emptyRow + '</tbody></table></div>' +
  '</section>'
}

function togglePulse(button) {
 const monthKey = button.getAttribute('data-month')
 const cell = button.closest && button.closest('.pulse')
 if (!cell || !monthKey) return
 const panel = cell.querySelector('.dhDetail[data-month="' + monthKey + '"]')
 if (!panel) return
 cell.querySelectorAll('.dhDetail').forEach(p => { if (p !== panel) p.hidden = true })
 panel.hidden = !panel.hidden
 button.setAttribute('aria-expanded', String(!panel.hidden))
}
