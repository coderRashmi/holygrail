// winner.js — Winner Portfolio using Portfolio Universe visual language (PM spec 8006340693)
// Same .compact table + .tableHead structure as Portfolio Universe.
// Two differences only: IPR as first column, Pulse section with stage intel + monthly history (colspan="3").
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

// Pulse section: global month and signal filter state
let selectedPulseMonth = null  // null = auto-latest; set to 'nov2026' etc. on user selection
let selectedPulseSignal = null // null = all companies; 'Add'/'Hold'/'Exit' = filtered

function sortWinner(col) {
 if (winnerSort.col === col) {
  winnerSort.dir = winnerSort.dir === 'asc' ? 'desc' : 'asc'
 } else {
  winnerSort = { col, dir: 'asc' }
 }
 showRanks()
}

function selectPulseMonth(key) {
 selectedPulseMonth = key
 selectedPulseSignal = null // reset signal filter when month changes
 showRanks()
}

function selectPulseSignal(signal) {
 selectedPulseSignal = selectedPulseSignal === signal ? null : signal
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
   const sortKey = selectedPulseMonth || months[0].key
   const sa = _getMonthSig(sortKey, a.ticker)?.status
   const sb = _getMonthSig(sortKey, b.ticker)?.status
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
 // Uses monthlySignals bundle global (built by compose.mjs from monthly signal data files).
 // As new months are added to the bundle, they appear here automatically.
 if (typeof monthlySignals !== 'undefined' && monthlySignals[monthKey]) {
  return monthlySignals[monthKey][ticker] || null
 }
 // Legacy fallback for nov2026 before monthlySignals was introduced
 if (monthKey === 'nov2026' && typeof novSignals !== 'undefined') {
  return novSignals[ticker] || null
 }
 return null
}

// Illustrative Stage Intelligence data — hardcoded for initial UI demonstration.
// Keys: NSE ticker symbols. Values: { stage, weeks, classification }
// classification: 'A' = Early Advance, 'B' = Established Advance, 'C' = Mature Advance
// These will be replaced by live Dhanvantari TradingView indicator output.
// Integration point: replace _stageIntelData lookup with indicator API response.
const _stageIntelData = {
 'TVSMOTOR': { stage: 'S2', weeks: 18, classification: 'B' },  // illustrative
 'CRAFTSMAN': { stage: 'S2', weeks: 5, classification: 'A' },  // illustrative
}
const _stageClassLabels = { A: 'Early Advance', B: 'Established Advance', C: 'Mature Advance' }

function stageIntelCell(r) {
 const data = _stageIntelData[r.ticker] || null
 if (!data) {
  return '<div class="stageIntel stagePending" title="Awaiting TradingView indicator">S? · —</div>'
 }
 const colorCls = (data.stage === 'S2' || data.stage === 'S1') ? 'stageBlue' : 'stageRed'
 const classLabel = data.classification
  ? (data.classification + ' – ' + (_stageClassLabels[data.classification] || ''))
  : ''
 return '<div class="stageIntel ' + colorCls + '">' +
  '<span class="stageCode">' + esc(data.stage) + '</span>' +
  '<span class="stageDur"> · ' + data.weeks + 'w</span>' +
  (classLabel ? '<br><small class="stageClass">' + esc(classLabel) + '</small>' : '') +
  '</div>'
}

function _signalDistribution(rows, monthKey) {
 const counts = { Add: 0, Hold: 0, Exit: 0, Pending: 0 }
 for (const r of rows) {
  const sig = _getMonthSig(monthKey, r.ticker)
  const status = (sig && sig.status && sig.status !== 'Pending') ? sig.status : 'Pending'
  counts[status] = (counts[status] || 0) + 1
 }
 return counts
}

function buildPulseFilterSection(allRows, months) {
 const activeMth = selectedPulseMonth || months[0].key
 const dist = _signalDistribution(allRows, activeMth)
 const activeMthObj = months.find(m => m.key === activeMth)
 const activeMthLabel = activeMthObj ? activeMthObj.label + ' ' + activeMthObj.year : ''

 const monthTabs = months.map((m, i) => {
  const isActive = m.key === activeMth
  return '<button class="pMTab' + (i === 0 ? ' latest' : '') + (isActive ? ' active' : '') +
   '" onclick="selectPulseMonth(\'' + m.key + '\')" aria-label="' + m.label + ' ' + m.year + '">' +
   m.label + ' \'' + String(m.year).slice(2) + '</button>'
 }).join('')

 const clearBtn = selectedPulseSignal
  ? '<button class="pClearFilter" onclick="selectPulseSignal(null)" aria-label="Clear signal filter">× All</button>'
  : ''

 // Proportional bar: flex values map to counts (minimum 0.5 so zero-count segments stay tiny but visible)
 const fA = Math.max(dist.Add, 0.5)
 const fH = Math.max(dist.Hold, 0.5)
 const fE = Math.max(dist.Exit, 0.5)
 const fP = dist.Pending > 0 ? dist.Pending : 0

 const segA = '<button class="pSeg pSegAdd' + (selectedPulseSignal === 'Add' ? ' active' : '') +
  '" style="flex:' + fA + '" onclick="selectPulseSignal(\'Add\')" aria-label="Filter Add: ' + dist.Add + ' companies">' +
  '<span>Add</span><b>' + dist.Add + '</b></button>'
 const segH = '<button class="pSeg pSegHold' + (selectedPulseSignal === 'Hold' ? ' active' : '') +
  '" style="flex:' + fH + '" onclick="selectPulseSignal(\'Hold\')" aria-label="Filter Hold: ' + dist.Hold + ' companies">' +
  '<span>Hold</span><b>' + dist.Hold + '</b></button>'
 const segE = '<button class="pSeg pSegExit' + (selectedPulseSignal === 'Exit' ? ' active' : '') +
  '" style="flex:' + fE + '" onclick="selectPulseSignal(\'Exit\')" aria-label="Filter Exit: ' + dist.Exit + ' companies">' +
  '<span>Exit</span><b>' + dist.Exit + '</b></button>'
 const segP = fP > 0
  ? '<span class="pSeg pSegPending" style="flex:' + fP + '">Pending · ' + dist.Pending + '</span>'
  : ''

 return '<div class="pFilterSection">' +
  '<div class="pFilterHeader">' +
   '<div class="pMonthTabs">' + monthTabs + '</div>' +
   (clearBtn ? '<div>' + clearBtn + '</div>' : '') +
  '</div>' +
  '<div class="pSignalBar" role="group" aria-label="Signal distribution · ' + esc(activeMthLabel) + '">' +
   segA + segH + segE + segP +
  '</div>' +
  '</div>'
}

function pulseCell(r) {
 const ticker = r.ticker
 const months = _allHistoricalMonths()
 const dotColors = { Add: 'green', Hold: 'blue', Exit: 'red' }
 const weekly = typeof snapshot === 'function' ? snapshot(r) : null
 const weeksLine = weekly?.weeks != null ? ' · ' + weekly.weeks + ' wks S2' + (weekly.manual ? ' (manual)' : '') : ''

 // Per-company month buttons: clicking toggles the detail panel for that company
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

 // pLayout: stage intelligence (left) + monthly history (right) within the 3-column pulse area
 return '<td colspan="3" class="pulse">' +
  '<div class="pLayout">' +
   '<div class="stageIntelCol">' + stageIntelCell(r) + '</div>' +
   '<div class="pHistoryCol"><div class="pTimeline">' + buttons + '</div>' + panels + '</div>' +
  '</div>' +
  '</td>'
}

function renderWinners(visible, q) {
 $('pageTitle').textContent = 'Winner Portfolio'
 $('modes').innerHTML = '<a href="#business">Portfolio Universe</a>'
 if (!loaded) { $('cards').innerHTML = ''; return }

 const growthRows = buildGrowthPortfolio()
 const eligible = growthRows.filter(r => r.ipr !== null).length
 $('selection').textContent = eligible + ' companies eligible · Stage 2 · ranked by IPS'

 const months = _allHistoricalMonths()
 // Initialise selectedPulseMonth to latest if unset or no longer in history
 if (!selectedPulseMonth || !months.some(m => m.key === selectedPulseMonth)) {
  selectedPulseMonth = months[0].key
 }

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
  '<div class="technicalBand">Pulse <small>· Stage · History · ' + esc(monthLabels) + '</small></div>' +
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

 // All pre-filter visible rows (used for signal distribution counts)
 const allVisible = growthRows.filter(r => visible(r) && (!q || [r.company, r.ticker].some(s => normalize(s || '').includes(q))))

 let filtered = applyWinnerSort(allVisible, winnerSort)

 // Apply signal filter: show only companies with the selected signal for the selected month
 if (selectedPulseSignal) {
  filtered = filtered.filter(r => {
   const sig = _getMonthSig(selectedPulseMonth, r.ticker)
   return sig && sig.status === selectedPulseSignal
  })
 }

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

 const activeMthLabel = months.find(m => m.key === selectedPulseMonth)?.label || ''
 const emptyRow = filtered.length === 0
  ? '<tr><td colspan="10" style="text-align:center;padding:16px">' +
   (selectedPulseSignal
    ? esc(selectedPulseSignal) + ' filter: no companies for ' + esc(activeMthLabel) + '. <button onclick="selectPulseSignal(null)" style="border:none;background:none;cursor:pointer;color:#416bff;text-decoration:underline">Show all</button>'
    : (growthRows.length ? 'No matches.' : 'No eligible companies in this period.'))
   + '</td></tr>'
  : ''

 const pFilterSection = buildPulseFilterSection(allVisible, months)

 const info = '<details class="winRules"><summary><small>ⓘ About this portfolio</small></summary><p>Eligible companies meet Business Quality (MACHINE ≥ 6) and Business Performance (Four Cylinders ≥ 6) thresholds with confirmed Stage 2. Companies are ranked by investment priority (IPR = relative rank). Business Attractiveness reflects the Business Rank score out of 610. Pulse shows the monthly technical signal — Add (green), Hold (blue), Exit (red). Stage Intelligence is illustrative and will be replaced by TradingView indicator output.</p></details>'

 $('cards').innerHTML = info + '<section class="winGrid"><header><h3>Winner Portfolio <span>' + eligible + '</span></h3></header>' +
  winnerHead +
  pFilterSection +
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
 // Collapse all panels and deactivate all month buttons in this row
 cell.querySelectorAll('.dhDetail').forEach(p => { p.hidden = true })
 cell.querySelectorAll('.pMonth').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-expanded', 'false') })
 if (!closing) {
  panel.hidden = false
  button.classList.add('active')
  button.setAttribute('aria-expanded', 'true')
 }
}
