// winner.js — Winner Portfolio (PO final spec Dec 2026)
// 12-column grid with 4 band groups:
//   GROUP 1 – Company Profile (3 cols):   IPR | Symbol | MCap
//   GROUP 2 – Fundamental Analysis (4):   Quality(MACHINE) | Performance(4Cyl) | Rank(BR) | Growth Catalysts(Spark)
//   GROUP 3 – QoQ (1 col):                QoQ directional arrow
//   GROUP 4 – Pulse (4 cols):             Stage | Month1 | Month2 | Month3
//
// Classification is computed server-side (rankings.js). Each row carries r.intel{} with
// winnerPortfolioEligible, ips, machineScore, cylinderScore. rankByIPS, snapshot, capOf,
// sectors, companyLink, esc, momentumBar, normalize, displayDate: bundle globals.

// Compatibility shim: monthly-view.js dhanRows calls winnerSelection(rows).ranked
// selectWinners, selectionLock, lockedRows are from selection-engine.mjs and state.js (bundle scope)
function winnerSelection(rows) {
 return selectWinners(rows, {capOf, snapshot, sectors, selectionLock, lockedRows})
}

// Sort and filter state
let winnerSort = { col: 'ipr', dir: 'asc' }
let selectedPulseSignal = null  // null = all; 'Add'/'Hold'/'Exit'
let selectedCapFilter = null    // null = all; 'Large'/'Mid'/'Small'
let selectedSectorFilter = null // null = all; 0–4 sector index
let selectedMonthOffset = 0     // 0 = latest completed months; increment for older

function sortWinner(col) {
 if (winnerSort.col === col) {
  winnerSort.dir = winnerSort.dir === 'asc' ? 'desc' : 'asc'
 } else {
  winnerSort = { col, dir: 'asc' }
 }
 showRanks()
}

function selectPulseSignal(signal) {
 selectedPulseSignal = selectedPulseSignal === signal ? null : signal
 showRanks()
}

function selectCapFilter(cap) {
 selectedCapFilter = selectedCapFilter === cap ? null : cap
 showRanks()
}

function selectSectorFilter(idx) {
 const n = idx === '' || idx === null ? null : +idx
 selectedSectorFilter = selectedSectorFilter === n ? null : n
 showRanks()
}

function resetWinnerFilters() {
 selectedPulseSignal = null
 selectedCapFilter = null
 selectedSectorFilter = null
 selectedMonthOffset = 0
 winnerSort = { col: 'ipr', dir: 'asc' }
 showRanks()
}

function shiftMonthOffset(delta) {
 const all = _allHistoricalMonths()
 const maxOffset = Math.max(0, all.length - 3)
 selectedMonthOffset = Math.max(0, Math.min(maxOffset, selectedMonthOffset + delta))
 showRanks()
}

// Returns exactly 3 month slots; null entries represent slots with no completed data
function getVisibleMonths() {
 const all = _allHistoricalMonths()
 const start = selectedMonthOffset
 const result = []
 for (let i = 0; i < 3; i++) {
  result.push(all[start + i] || null)
 }
 return result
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
 const sigOrder = { Add: 0, Hold: 1, Exit: 2 }
 const stageClassOrder = { A: 0, B: 1, C: 2 }
 return [...rows].sort((a, b) => {
  let av, bv
  if (col === 'ipr') { av = a.ipr; bv = b.ipr }
  else if (col === 'company') { av = a.ticker || a.company; bv = b.ticker || b.company }
  else if (col === 'cap') {
   av = a.cap != null ? (capOrder[a.cap] ?? null) : null
   bv = b.cap != null ? (capOrder[b.cap] ?? null) : null
  }
  else if (col === 'bq') { av = a.machine; bv = b.machine }
  else if (col === 'bp') { av = a.four; bv = b.four }
  else if (col === 'battr') { av = a.businessRank; bv = b.businessRank }
  else if (col === 'catalysts') { av = a.spark?.counts?.[0] ?? null; bv = b.spark?.counts?.[0] ?? null }
  else if (col === 'qoq') { av = 0; bv = 0 } // neutral placeholder — stable sort
  else if (col === 'stageIntel') {
   const da = _stageIntelData[a.ticker], db = _stageIntelData[b.ticker]
   // Data present first; within data: class A<B<C, then weeks descending
   av = da ? (stageClassOrder[da.classification] ?? 3) * 1000 - (da.weeks || 0) : 100000
   bv = db ? (stageClassOrder[db.classification] ?? 3) * 1000 - (db.weeks || 0) : 100000
  }
  else if (col.startsWith('month_')) {
   const monthKey = col.slice(6)
   const sa = _getMonthSig(monthKey, a.ticker)
   const sb = _getMonthSig(monthKey, b.ticker)
   av = (sa && sa.status && sa.status !== 'Pending') ? (sigOrder[sa.status] ?? null) : null
   bv = (sb && sb.status && sb.status !== 'Pending') ? (sigOrder[sb.status] ?? null) : null
  }
  if (av === null || av === undefined) { if (bv === null || bv === undefined) return 0; return 1 }
  if (bv === null || bv === undefined) return -1
  const primary = typeof av === 'string' ? mult * av.localeCompare(bv) : mult * (av - bv)
  if (primary !== 0) return primary
  return (a.ipr ?? Infinity) - (b.ipr ?? Infinity)
 })
}

// Returns all COMPLETED months from Nov 2026 to the previous Kolkata month.
// The current in-progress month is excluded: its candle is not yet closed and no assessment
// exists. December 2026 (and later in-progress months) will only appear after they are
// completed and their assessment is generated. This is the core business rule (PO §8).
function _allHistoricalMonths() {
 const START_YEAR = 2026, START_MONTH = 10 // November = month index 10 (0-based)
 const now = new Date()
 const kolStr = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })
 const kolNow = new Date(kolStr)
 const monNames = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
 const months = []
 // Start from the PREVIOUS month — the latest completed monthly candle
 let y = kolNow.getFullYear(), m = kolNow.getMonth()
 if (m === 0) { m = 11; y-- } else { m-- }
 while (y > START_YEAR || (y === START_YEAR && m >= START_MONTH)) {
  const mon = monNames[m]
  months.push({ key: mon + y, label: mon.charAt(0).toUpperCase() + mon.slice(1), year: y, month: m })
  if (m === 0) { m = 11; y-- } else { m-- }
 }
 return months // newest-first; excludes current in-progress month
}

function _getMonthSig(monthKey, ticker) {
 // Uses monthlySignals bundle global (built by compose.mjs from monthly signal data files).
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
const _stageIntelData = {
 'TVSMOTOR': { stage: 'S2', weeks: 18, classification: 'B' },  // illustrative
 'CRAFTSMAN': { stage: 'S2', weeks: 5, classification: 'A' },  // illustrative
}
const _stageClassLabels = { A: 'Early Advance', B: 'Established Advance', C: 'Mature Advance' }

function stageIntelTd(r) {
 const data = _stageIntelData[r.ticker] || null
 if (!data) return '<td class="stageIntelTd stagePending" title="Awaiting TradingView indicator">—</td>'
 return '<td class="stageIntelTd" title="' + esc(_stageClassLabels[data.classification] || '') + '">' +
  esc(data.stage) + ' · ' + data.weeks + 'w · ' + esc(data.classification || '—') + '</td>'
}

// Monthly signal as a coloured dot (green=Add, blue=Hold, red=Exit, grey=Pending)
function monthSignalTd(r, month) {
 if (!month) return '<td class="pMonthTd pSigPending"><span class="pDot pDotPending" title="No data"></span></td>'
 const sig = _getMonthSig(month.key, r.ticker)
 const status = (sig && sig.status && sig.status !== 'Pending') ? sig.status : null
 if (!status) return '<td class="pMonthTd pSigPending" data-month="' + month.key + '"><span class="pDot pDotPending" title="' + esc(month.label) + ' — Pending"></span></td>'
 return '<td class="pMonthTd pSig' + status + '" data-month="' + month.key + '"><span class="pDot pDot' + status + '" title="' + esc(month.label + ' \'' + String(month.year).slice(2) + ' — ' + status) + '"></span></td>'
}

// QoQ direction indicator — neutral placeholder until two completed quarters are available
function qoqTd(r) {
 const ticker = esc(r.ticker || r.company)
 return '<td class="wQoqTd"><a class="wQoqArrow wQoqNeutral" href="#qoq/' + ticker + '" title="Quarterly Performance History — detailed comparison coming in a future release" aria-label="' + ticker + ' quarterly direction: neutral (no comparable data)">→</a></td>'
}

// Placeholder page for QoQ navigation — rendered when hash is #qoq/<ticker>
function renderQoqPlaceholder(ticker) {
 $('pageTitle').textContent = 'Quarterly Performance History'
 $('modes').innerHTML = '<a href="#winner">← Winner Portfolio</a>'
 $('selection').textContent = ''
 const sym = esc(ticker || '')
 $('cards').innerHTML = '<section class="qoqPlaceholder">' +
  '<div class="qoqPlaceholderInner">' +
   '<div class="qoqSymbol">' + sym + '</div>' +
   '<h3>Quarterly Performance History</h3>' +
   '<p>Detailed quarterly comparison will be introduced in a future release.</p>' +
   '<p class="qoqNote">This page is ready for QoQ analysis once two completed quarterly assessments are available for ' + sym + '.</p>' +
   '<a class="qoqBack" href="#winner">← Return to Winner Portfolio</a>' +
  '</div>' +
  '</section>'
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

function _capDistribution(rows) {
 const counts = { Large: 0, Mid: 0, Small: 0 }
 for (const r of rows) {
  const c = r.cap
  if (c && c in counts) counts[c]++
 }
 return counts
}

function buildPulseFilterSection(allRows, visibleMonths) {
 const refMonth = visibleMonths.find(m => m !== null) || _allHistoricalMonths()[0]
 const sigDist = refMonth ? _signalDistribution(allRows, refMonth.key) : { Add: 0, Hold: 0, Exit: 0, Pending: allRows.length }
 const capDist = _capDistribution(allRows)
 const all = _allHistoricalMonths()
 const maxOffset = Math.max(0, all.length - 3)
 const canPrev = selectedMonthOffset < maxOffset
 const canNext = selectedMonthOffset > 0

 // Sector dropdown (5 sectors, matches sectors.js order)
 const sectorNames = ['Consumption', 'Industrials', 'Healthcare & Chemicals', 'Technology', 'Financials']
 const sectorOpts = '<option value="">All Sectors</option>' +
  sectorNames.map((name, i) =>
   '<option value="' + i + '"' + (selectedSectorFilter === i ? ' selected' : '') + '>' + esc(name) + '</option>'
  ).join('')
 const sectorSelect = '<select class="wSectorSelect" onchange="selectSectorFilter(this.value)" aria-label="Filter by sector">' + sectorOpts + '</select>'

 const fA = Math.max(sigDist.Add, 0.5), fH = Math.max(sigDist.Hold, 0.5), fE = Math.max(sigDist.Exit, 0.5)
 const fP = sigDist.Pending > 0 ? sigDist.Pending : 0
 const segA = '<button class="pSeg pSegAdd' + (selectedPulseSignal === 'Add' ? ' active' : '') +
  '" style="flex:' + fA + '" onclick="selectPulseSignal(\'Add\')" aria-label="' + sigDist.Add + ' Add">' +
  '<span>Add</span><b>' + sigDist.Add + '</b></button>'
 const segH = '<button class="pSeg pSegHold' + (selectedPulseSignal === 'Hold' ? ' active' : '') +
  '" style="flex:' + fH + '" onclick="selectPulseSignal(\'Hold\')" aria-label="' + sigDist.Hold + ' Hold">' +
  '<span>Hold</span><b>' + sigDist.Hold + '</b></button>'
 const segE = '<button class="pSeg pSegExit' + (selectedPulseSignal === 'Exit' ? ' active' : '') +
  '" style="flex:' + fE + '" onclick="selectPulseSignal(\'Exit\')" aria-label="' + sigDist.Exit + ' Exit">' +
  '<span>Exit</span><b>' + sigDist.Exit + '</b></button>'
 const segP = fP > 0 ? '<span class="pSeg pSegPending" style="flex:' + fP + '">Pending · ' + sigDist.Pending + '</span>' : ''

 const cL = '<button class="pSeg pSegCap' + (selectedCapFilter === 'Large' ? ' active' : '') +
  '" onclick="selectCapFilter(\'Large\')" aria-label="' + capDist.Large + ' Large-cap">' +
  '<span>Large</span><b>' + capDist.Large + '</b></button>'
 const cM = '<button class="pSeg pSegCap' + (selectedCapFilter === 'Mid' ? ' active' : '') +
  '" onclick="selectCapFilter(\'Mid\')" aria-label="' + capDist.Mid + ' Mid-cap">' +
  '<span>Mid</span><b>' + capDist.Mid + '</b></button>'
 const cS = '<button class="pSeg pSegCap' + (selectedCapFilter === 'Small' ? ' active' : '') +
  '" onclick="selectCapFilter(\'Small\')" aria-label="' + capDist.Small + ' Small-cap">' +
  '<span>Small</span><b>' + capDist.Small + '</b></button>'

 const anyActive = selectedPulseSignal || selectedCapFilter || selectedSectorFilter !== null
 const resetBtn = anyActive
  ? '<button class="pResetBtn" onclick="resetWinnerFilters()" aria-label="Reset all filters">Reset ×</button>'
  : ''

 const monthLabel = refMonth ? esc(refMonth.label + ' \'' + String(refMonth.year).slice(2)) : ''
 const prevBtn = canPrev ? '<button class="pNavBtn" onclick="shiftMonthOffset(1)" aria-label="Older months">◀</button>' : ''
 const nextBtn = canNext ? '<button class="pNavBtn" onclick="shiftMonthOffset(-1)" aria-label="Newer months">▶</button>' : ''
 const monthRange = visibleMonths.filter(m => m).map(m => m.label + ' \'' + String(m.year).slice(2)).join(' · ')
 const monthNav = (canPrev || canNext)
  ? '<div class="pMonthNav">' + prevBtn + '<span class="pNavRange">' + esc(monthRange) + '</span>' + nextBtn + '</div>'
  : ''

 return '<div class="pFilterSection">' +
  '<div class="pFilterRow pSectorRow">' +
   '<div class="pFilterGroup pSectorGroup"><span class="pFilterLabel">Sector</span>' + sectorSelect + '</div>' +
   (resetBtn ? '<div class="pFilterReset">' + resetBtn + '</div>' : '') +
  '</div>' +
  '<div class="pFilterRow">' +
   '<div class="pFilterGroup"><span class="pFilterLabel">Signal · ' + monthLabel + '</span>' +
    '<div class="pSignalBar" role="group" aria-label="Signal distribution">' + segA + segH + segE + segP + '</div>' +
   '</div>' +
   '<div class="pFilterGroup pCapGroup"><span class="pFilterLabel">Market Cap</span>' +
    '<div class="pCapBar" role="group" aria-label="Market cap distribution">' + cL + cM + cS + '</div>' +
   '</div>' +
  '</div>' +
  (monthNav ? '<div class="pFilterRow pFilterNav">' + monthNav + '</div>' : '') +
  '</div>'
}

function renderWinners(visible, q) {
 $('pageTitle').textContent = 'Winner Portfolio'
 $('modes').innerHTML = '<a href="#business">Portfolio Universe</a>'
 if (!loaded) { $('cards').innerHTML = ''; return }

 const growthRows = buildGrowthPortfolio()
 const eligible = growthRows.filter(r => r.ipr !== null).length
 $('selection').textContent = eligible + ' companies eligible · Stage 2 · ranked by IPS'

 const visibleMonths = getVisibleMonths()

 const sa = (col) => winnerSort.col === col ? (winnerSort.dir === 'asc' ? '↑' : '↓') : '↕'
 const sc = (col) => winnerSort.col === col ? 'active' : ''

 // Pulse: 3 month column headers (empty span for null slots)
 const monthHeads = visibleMonths.map(m =>
  m
   ? '<button onclick="sortWinner(\'month_' + m.key + '\')" class="' + sc('month_' + m.key) + '" aria-label="Sort by ' + m.label + ' ' + m.year + '">' +
     '<strong>' + m.label + ' \'' + String(m.year).slice(2) + '</strong>' +
     '<span class="method">' + sa('month_' + m.key) + '</span></button>'
   : '<span></span>'
 ).join('')

 // 4 band groups: Profile(3) + FA(4) + QoQ(1) + Pulse(4) = 12 cols
 const winnerHead = '<div class="tableHead">' +
  '<div class="identity">Company Profile</div>' +
  '<div class="quarterBand">Fundamental Analysis</div>' +
  '<div class="qoqBand">QoQ</div>' +
  '<div class="technicalBand">Pulse</div>' +
  // GROUP 1 — Company Profile (cols 1–3)
  '<button onclick="sortWinner(\'ipr\')" class="' + sc('ipr') + '">' +
   '<strong>IPR</strong><span class="method">' + sa('ipr') + '</span></button>' +
  '<button onclick="sortWinner(\'company\')" class="' + sc('company') + '">' +
   '<strong>Symbol</strong><span class="method">' + sa('company') + '</span></button>' +
  '<button onclick="sortWinner(\'cap\')" class="' + sc('cap') + '">' +
   '<strong>MCap</strong><span class="method">' + sa('cap') + '</span></button>' +
  // GROUP 2 — Fundamental Analysis (cols 4–7)
  '<button onclick="sortWinner(\'bq\')" class="' + sc('bq') + '">' +
   '<strong>Quality</strong><span class="method">MACHINE ' + sa('bq') + '</span></button>' +
  '<button onclick="sortWinner(\'bp\')" class="' + sc('bp') + '">' +
   '<strong>Performance</strong><span class="method">Four Cylinders ' + sa('bp') + '</span></button>' +
  '<button onclick="sortWinner(\'battr\')" class="' + sc('battr') + '" title="Business Rank — composite 23-row rubric, sector 145 + fundamental 220 + technical 205 + promoter 40 = 610 total">' +
   '<strong>Rank</strong><span class="method">Business Rank ' + sa('battr') + '</span></button>' +
  '<button onclick="sortWinner(\'catalysts\')" class="' + sc('catalysts') + '">' +
   '<strong>Growth Catalysts</strong><span class="method">Spark Plugs ' + sa('catalysts') + '</span>' + sparkLegend + '</button>' +
  // GROUP 3 — QoQ (col 8)
  '<button onclick="sortWinner(\'qoq\')" class="' + sc('qoq') + '">' +
   '<strong>QoQ</strong><span class="method">' + sa('qoq') + '</span></button>' +
  // GROUP 4 — Pulse: Stage first, then month columns (cols 9–12)
  '<button onclick="sortWinner(\'stageIntel\')" class="' + sc('stageIntel') + '">' +
   '<strong>Stage</strong><span class="method">' + sa('stageIntel') + '</span></button>' +
  monthHeads +
  '</div>'

 // All pre-filter visible rows (used for distribution counts)
 const allVisible = growthRows.filter(r => visible(r) && (!q || [r.company, r.ticker].some(s => normalize(s || '').includes(q))))

 let filtered = applyWinnerSort(allVisible, winnerSort)

 if (selectedSectorFilter !== null) {
  filtered = filtered.filter(r => r.sector === selectedSectorFilter)
 }

 if (selectedCapFilter) {
  filtered = filtered.filter(r => r.cap === selectedCapFilter)
 }

 if (selectedPulseSignal) {
  const refKey = visibleMonths.find(m => m !== null)?.key
  filtered = filtered.filter(r => {
   const sig = _getMonthSig(refKey, r.ticker)
   return sig && sig.status === selectedPulseSignal
  })
 }

 const rows = filtered.map(r => {
  const toneClass = 'tone' + (r.ipr != null ? Math.min(5, r.ipr) : 0)
  // Col 1: IPR
  const iprCell = r.ipr !== null ? '<td>' + r.ipr + '</td>' : '<td class="missing">—</td>'
  // Col 2: Symbol — NSE ticker as primary (unless BSE-only), company name as subtitle
  const dateTitle = typeof displayDate === 'function' ? displayDate(r.date || '') : (r.date || '')
  const displaySymbol = (!r.bseOnly && r.ticker) ? r.ticker : r.company
  const symbolLink = '<a title="' + esc(dateTitle) + '" href="' + companyLink(r) + '">' + esc(displaySymbol) + '</a>'
  const companySub = (!r.bseOnly && r.ticker && r.company !== r.ticker)
   ? '<small class="profileCompany">' + esc(r.company) + '</small>'
   : ''
  const sectorLabel = r.sectorName ? '<small class="profileSector">' + esc(r.sectorName) + '</small>' : ''
  const symbolCell = '<td><span class="mobileRank">' + (r.ipr ? '#' + r.ipr + ' · ' : '') + '</span>' + symbolLink + companySub + sectorLabel + '</td>'
  // Col 3: MCap
  const capCell = '<td data-label="Market cap">' + esc(capOf(r) || '—') + '</td>'
  // Col 4: Quality (MACHINE)
  const bqCell = '<td>' + (r.machine !== null && Number.isFinite(r.machine) ? r.machine.toFixed(1) : '—') + '</td>'
  // Col 5: Performance (Four Cylinders)
  const bpCell = '<td>' + (r.four !== null && Number.isFinite(r.four) ? r.four.toFixed(1) : '—') + '</td>'
  // Col 6: Rank (Business Rank)
  const battrCell = r.businessRank != null
   ? '<td><a href="' + companyLink(r) + '&amp;view=business">' + r.businessRank + '</a></td>'
   : '<td class="missing">—</td>'
  // Col 7: Growth Catalysts (Spark Plugs)
  const catalystsCell = '<td>' + (r.spark ? momentumBar(r.company, r.spark) : '—') + '</td>'
  // Col 8: QoQ directional arrow
  // Col 9: Stage (first in Pulse group)
  // Cols 10–12: Monthly signal dots
  const monthCells = visibleMonths.map(m => monthSignalTd(r, m)).join('')
  return '<tr class="' + toneClass + '">' +
   iprCell + symbolCell + capCell +
   bqCell + bpCell + battrCell + catalystsCell +
   qoqTd(r) +
   stageIntelTd(r) + monthCells +
   '</tr>'
 }).join('')

 const hasFilters = selectedPulseSignal || selectedCapFilter || selectedSectorFilter !== null
 const emptyRow = filtered.length === 0
  ? '<tr><td colspan="12" style="text-align:center;padding:16px">' +
   (hasFilters
    ? (selectedSectorFilter !== null ? esc(sectors[selectedSectorFilter] || '') + ' sector' : '') +
      (selectedCapFilter ? (selectedSectorFilter !== null ? ' + ' : '') + esc(selectedCapFilter) + ' cap' : '') +
      (selectedPulseSignal ? ((selectedSectorFilter !== null || selectedCapFilter) ? ' + ' : '') + esc(selectedPulseSignal) + ' signal filter' : '') +
      ': no matches. <button onclick="resetWinnerFilters()" style="border:none;background:none;cursor:pointer;color:#416bff;text-decoration:underline">Reset</button>'
    : (growthRows.length ? 'No matches.' : 'No eligible companies in this period.'))
   + '</td></tr>'
  : ''

 const pFilterSection = buildPulseFilterSection(allVisible, visibleMonths)

 const info = '<details class="winRules"><summary><small>ⓘ About this portfolio</small></summary><p>Eligible companies meet Business Quality (MACHINE ≥ 6) and Business Performance (Four Cylinders ≥ 6) thresholds with confirmed Stage 2. Companies are ranked by investment priority (IPR = relative rank). Rank is Business Rank out of 610. Pulse signal counts correspond to the latest completed monthly candle — the current in-progress month is excluded. Stage Intelligence is illustrative and will be replaced by TradingView indicator output. QoQ shows directional trend — neutral placeholder until two completed quarters are available.</p></details>'

 $('cards').innerHTML = info + '<section class="winGrid"><header><h3>Winner Portfolio <span>' + eligible + '</span></h3></header>' +
  pFilterSection +
  '<div class="tableScroller">' +
   winnerHead +
   '<table class=compact><tbody>' + rows + emptyRow + '</tbody></table>' +
  '</div>' +
  '</section>'
}
