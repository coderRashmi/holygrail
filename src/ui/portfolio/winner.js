// winner.js — Winner Portfolio using Portfolio Universe visual language (PM spec 8006340693)
// Same .compact table + .tableHead structure as Portfolio Universe.
// Two differences only: IPR as first column, reverse-chronological monthly Pulse history (colspan="3").
// Classification is computed server-side (rankings.js). Each row carries r.intel{} with
// winnerPortfolioEligible, ips, machineScore, cylinderScore. rankByIPS, snapshot, capOf,
// sectors, companyLink, esc, momentumBar, normalize, displayDate: bundle globals.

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
  else if (col === 'cap') {
   av = a.cap != null ? (capOrder[a.cap] ?? null) : null
   bv = b.cap != null ? (capOrder[b.cap] ?? null) : null
  }
  else if (col === 'bq') { av = a.machine; bv = b.machine }
  else if (col === 'bp') { av = a.four; bv = b.four }
  else if (col === 'catalysts') { av = a.spark?.counts?.[0] ?? null; bv = b.spark?.counts?.[0] ?? null }
  else if (col === 'battr') { av = a.businessRank; bv = b.businessRank }
  else if (col === 'pulse') {
   const months = _allHistoricalMonths()
   const latestKey = months[0].key // newest first, index 0 is latest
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

function _allHistoricalMonths() {
 // Returns all months from Nov 2026 (first month with signal data) to current Kolkata month.
 // Newest first (reverse chronological order). Insert new months at the beginning as they arrive.
 const START_YEAR = 2026, START_MONTH = 10 // November = month index 10 (0-based)
 const now = new Date()
 const kolStr = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })
 const kolNow = new Date(kolStr)
 const monNames = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
 const months = []
 let y = kolNow.getFullYear(), m = kolNow.getMonth()
 while (y > START_YEAR || (y === START_YEAR && m >= START_MONTH)) {
  const mon = monNames[m]
  months.push({ key: mon + y, label: mon.charAt(0).toUpperCase() + mon.slice(1), year: y, month: m })
  if (m === 0) { m = 11; y-- } else { m-- }
 }
 return months // newest first
}

function _getMonthSig(monthKey, ticker) {
 // Map monthKey → signal global. Naming convention: 'nov2026' → novSignals, 'dec2026' → decSignals.
 // Add new entries here as monthly signal globals are added to the bundle.
 const registry = {
  'nov2026': typeof novSignals !== 'undefined' ? novSignals : null,
  'dec2026': typeof decSignals !== 'undefined' ? decSignals : null,
 }
 const signals = registry[monthKey] || null
 return signals ? signals[ticker] || null : null
}

function pulseCell(r) {
 const ticker = r.ticker
 const months = _allHistoricalMonths()
 const dotColors = { Add: 'green', Hold: 'blue', Exit: 'red' }
 const weekly = typeof snapshot === 'function' ? snapshot(r) : null
 const weeksLine = weekly?.weeks != null ? ' · ' + weekly.weeks + ' wks S2' + (weekly.manual ? ' (manual)' : '') : ''

 // One button per month, newest first. .latest marks the most recent month.
 const buttons = months.map((m, i) => {
  const sig = _getMonthSig(m.key, ticker)
  const hasSignal = sig && sig.status && sig.status !== 'Pending'
  const dotCls = hasSignal ? (dotColors[sig.status] || 'grey') : 'blank'
  const statusLabel = hasSignal ? sig.status : 'Pending'
  const latestCls = i === 0 ? ' latest' : ''
  return '<button class="pMonth' + latestCls + '" data-month="' + m.key +
   '" onclick="togglePulse(this)" aria-label="' + esc(ticker) + ' ' + m.label + ' · ' + esc(statusLabel) + '"' +
   ' aria-expanded="false"><span class="pMonthLbl">' + m.label + '</span>' +
   '<span class="pDot ' + dotCls + '"></span></button>'
 }).join('')

 // Per-month detail panels (hidden until clicked)
 const panels = months.map(m => {
  const sig = _getMonthSig(m.key, ticker)
  if (!sig || !sig.status || sig.status === 'Pending') return ''
  const info = sig.close
   ? '<p>₹' + sig.close.toFixed(2) + ' vs ₹' + (sig.prior ? sig.prior.toFixed(2) : '—') + ' · RSI ' + (sig.rsi ? sig.rsi.toFixed(1) : '—') + ' · RS ' + (sig.rs != null ? (100 * sig.rs).toFixed(1) + '%' : '—') + ' · ' + sig.n + ' closes' + weeksLine + '</p>'
   : ''
  const counter = sig.status === 'Exit' && r.stage === 'S2' ? '<p><small>Counter-thesis: Exit signal conflicts with Stage 2 position. Verify chart before acting.</small></p>' : ''
  return '<div class="dhDetail" data-month="' + m.key + '" hidden><b>' + m.label + ' ' + m.year + ' · ' + esc(ticker) + '</b>' + info + counter + '<a href="' + companyLink(r) + '">Company research →</a></div>'
 }).join('')

 // colspan="3": spans Stage + Weeks + Chart column slots from Universe grid
 return '<td colspan="3" class="pulse"><div class="pTimeline">' + buttons + '</div>' + panels + '</td>'
}

function renderWinners(visible, q) {
 $('pageTitle').textContent = 'Winner Portfolio'
 $('modes').innerHTML = '<a href="#business">Portfolio Universe</a>'
 if (!loaded) { $('cards').innerHTML = ''; return }

 const growthRows = buildGrowthPortfolio()
 const eligible = growthRows.filter(r => r.ipr !== null).length
 $('selection').textContent = eligible + ' companies eligible · Stage 2 · ranked by IPS'

 const months = _allHistoricalMonths()
 // Show latest 3 month labels in the band header
 const monthLabels = months.slice(0, 3).map(m => m.label).join(' | ')

 // Sort helpers
 const sa = (col) => winnerSort.col === col ? (winnerSort.dir === 'asc' ? '↑' : '↓') : '↕'
 const sc = (col) => winnerSort.col === col ? 'active' : ''

 // tableHead: same structure as Portfolio Universe
 // identity spans 2 (IPR + Company), quarterBand spans 5 (Cap + 4 scores), technicalBand spans 3 (Pulse)
 const winnerHead = '<div class="tableHead">' +
  '<div class="identity">Company Profile</div>' +
  '<div class="quarterBand">Fundamental Analysis</div>' +
  '<div class="technicalBand">Pulse <small>· ' + esc(monthLabels) + '</small></div>' +
  '<span onclick="sortWinner(\'ipr\')" style="cursor:pointer">IPR ' + sa('ipr') + '</span>' +
  '<span>Company</span>' +
  '<span>Market Cap</span>' +
  '<button onclick="sortWinner(\'bp\')" aria-label="Sort by Business Performance" class="' + sc('bp') + '">' +
   '<strong>Business Performance</strong><span class="method">Four Cylinders ' + sa('bp') + '</span></button>' +
  '<button onclick="sortWinner(\'bq\')" aria-label="Sort by Business Quality" class="' + sc('bq') + '">' +
   '<strong>Business Quality</strong><span class="method">MACHINE ' + sa('bq') + '</span></button>' +
  '<button onclick="sortWinner(\'catalysts\')" aria-label="Sort by Growth Catalysts" class="' + sc('catalysts') + '">' +
   '<strong>Growth Catalysts</strong><span class="method">Spark Plugs ' + sa('catalysts') + '</span>' + sparkLegend + '</button>' +
  '<button onclick="sortWinner(\'battr\')" aria-label="Sort by Business Attractiveness" class="' + sc('battr') + '">' +
   '<strong>Business Attractiveness</strong><span class="method">Business Rank ' + sa('battr') + '</span></button>' +
  '<button onclick="sortWinner(\'pulse\')" style="grid-column:span 3" class="' + sc('pulse') + '">' +
   '<strong>Pulse</strong><span class="method">' + esc(monthLabels) + '</span></button>' +
  '</div>'

 const filtered = applyWinnerSort(
  growthRows.filter(r => visible(r) && (!q || [r.company, r.ticker].some(s => normalize(s || '').includes(q)))),
  winnerSort,
 )

 const rows = filtered.map(r => {
  const toneClass = 'tone' + (r.ipr != null ? Math.min(5, r.ipr) : 0)
  const iprCell = r.ipr !== null ? '<td>' + r.ipr + '</td>' : '<td class="missing">—</td>'
  const dateTitle = typeof displayDate === 'function' ? displayDate(r.date || '') : (r.date || '')
  const link = '<a title="' + esc(dateTitle) + '" href="' + companyLink(r) + '">' + esc(r.company) + '</a>'
  const sectorLabel = r.sectorName ? '<small class="profileSector">' + esc(r.sectorName) + '</small>' : ''
  const companyCell = '<td><span class="mobileRank">' + (r.ipr ? '#' + r.ipr + ' · ' : '') + '</span>' + link + sectorLabel + '</td>'
  const capCell = '<td data-label="Market cap">' + esc(capOf(r) || '—') + '</td>'
  const bpCell = '<td>' + (r.four !== null && Number.isFinite(r.four) ? r.four.toFixed(1) : '—') + '</td>'
  const bqCell = '<td>' + (r.machine !== null && Number.isFinite(r.machine) ? r.machine.toFixed(1) : '—') + '</td>'
  const catalystsCell = '<td>' + (r.spark ? momentumBar(r.company, r.spark) : '—') + '</td>'
  const battrCell = r.businessRank != null
   ? '<td><a href="' + companyLink(r) + '&amp;view=business">' + r.businessRank + '</a></td>'
   : '<td class="missing">—</td>'
  return '<tr class="' + toneClass + '">' + iprCell + companyCell + capCell + bpCell + bqCell + catalystsCell + battrCell + pulseCell(r) + '</tr>'
 }).join('')

 const emptyRow = filtered.length === 0
  ? '<tr><td colspan="10" style="text-align:center;padding:16px">' + (growthRows.length ? 'No matches.' : 'No eligible companies in this period.') + '</td></tr>'
  : ''

 const info = '<details class="winRules"><summary><small>ⓘ About this portfolio</small></summary><p>Eligible companies meet Business Quality (MACHINE ≥ 6) and Business Performance (Four Cylinders ≥ 6) thresholds with confirmed Stage 2. Companies are ranked by investment priority (IPR = relative rank). Business Attractiveness reflects the Business Rank score out of 610. Pulse is the monthly technical signal — Add (green), Hold (blue), Exit (red).</p></details>'

 $('cards').innerHTML = info + '<section class="winGrid"><header><h3>Winner Portfolio <span>' + eligible + '</span></h3></header>' +
  winnerHead +
  '<table class=compact><tbody>' + rows + emptyRow + '</tbody></table>' +
  '</section>'
}

function togglePulse(button) {
 const monthKey = button.getAttribute('data-month')
 const cell = button.closest && button.closest('.pulse')
 if (!cell || !monthKey) return
 const panel = cell.querySelector('.dhDetail[data-month="' + monthKey + '"]')
 if (!panel) return
 const closing = !panel.hidden
 // Collapse all panels and deactivate all month buttons
 cell.querySelectorAll('.dhDetail').forEach(p => { p.hidden = true })
 cell.querySelectorAll('.pMonth').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-expanded', 'false') })
 if (!closing) {
  panel.hidden = false
  button.classList.add('active')
  button.setAttribute('aria-expanded', 'true')
 }
}
