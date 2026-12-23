// winner.js — two-bucket Winner Portfolio (Growth / Turnaround) per PM spec 8002136763 / 8002314932
// classifyFromRecord, rankByIPS: available in bundle scope (inlined from shared modules)
// snapshot, capOf, sectors, companyLink, esc, momentumBar, normalize: bundle globals

// Compatibility shim: monthly-view.js dhanRows calls winnerSelection(rows).ranked
// selectWinners, selectionLock, lockedRows are from selection-engine.mjs and state.js (bundle scope)
function winnerSelection(rows) {
 return selectWinners(rows, {capOf, snapshot, sectors, selectionLock, lockedRows})
}

// Module-level sort and tab state
let winnerTab = 'Growth'
let winnerSort = { col: 'ipr', dir: 'asc' }

function switchWinnerTab(tab) {
 winnerTab = tab
 showRanks()
}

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
  const stage = snapshot(r)?.stage || null
  const cls = classifyFromRecord(r, { stage })
  if (!cls.winnerPortfolioEligible) continue
  result.push({
   ...r,
   ticker: (r.research && r.research.ticker) || r.ticker || '',
   company: r.research?.name || r.ticker || '',
   sectorName: sectors[r.sector] || '',
   cap: capOf(r),
   stage,
   machine: cls.snapshot?.machine ?? null,
   four: cls.snapshot?.cylinders ?? null,
   ips: cls.ips,
   snapshot: cls.snapshot,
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
  else if (col === 'cap') { av = capOrder[a.cap] ?? 99; bv = capOrder[b.cap] ?? 99; return mult * (av - bv) }
  else if (col === 'bq') { av = a.machine; bv = b.machine }
  else if (col === 'bp') { av = a.four; bv = b.four }
  else if (col === 'catalysts') { av = a.spark?.net ?? null; bv = b.spark?.net ?? null }
  else if (col === 'battr') { av = a.businessRank; bv = b.businessRank }
  else if (col === 'pulse') {
   const ns = typeof novSignals !== 'undefined' ? novSignals : {}
   av = pulseOrder[ns[a.ticker]?.status] ?? 99
   bv = pulseOrder[ns[b.ticker]?.status] ?? 99
   return mult * (av - bv)
  }
  // nulls last regardless of direction
  if (av === null || av === undefined) return 1
  if (bv === null || bv === undefined) return -1
  if (typeof av === 'string') return mult * av.localeCompare(bv)
  return mult * (av - bv)
 })
}

function pulseCell(r) {
 const ticker = r.ticker
 const ns = typeof novSignals !== 'undefined' ? novSignals : {}
 const sig = ns[ticker]
 const status = sig?.status
 if (!status || status === 'Pending') return '<td class="pulse grey">—</td>'
 const cls = { Add: 'green', Hold: 'blue', Exit: 'red' }[status] || 'grey'
 const info = sig.close ? '<p>₹' + sig.close.toFixed(2) + ' · RSI ' + (sig.rsi ? sig.rsi.toFixed(1) : '—') + '</p>' : ''
 // button is wrapped in a div so button.parentElement.nextElementSibling resolves to the detail div
 return '<td class="pulse ' + cls + '"><div><button onclick="toggleWinner(this)" aria-label="Pulse ' + esc(status) + ' for ' + esc(ticker) + '">' + esc(status) + '</button></div><div class="dhDetail" hidden><b>' + esc(status) + ' · ' + esc(ticker) + '</b>' + info + '<a href="' + companyLink(r) + '">Company research →</a></div></td>'
}

function renderWinners(visible, q) {
 $('pageTitle').textContent = 'Winner Portfolio'
 $('modes').innerHTML = '<a href="#business">Portfolio Universe</a>'
 if (!loaded) { $('cards').innerHTML = ''; return }

 const growthRows = buildGrowthPortfolio()
 const eligible = growthRows.filter(r => r.ipr !== null).length
 $('selection').textContent = eligible + ' Growth companies · Stage 2 · Turnaround selection pending'

 const tabs = '<div class="winTabs" role="tablist">' +
  ['Growth', 'Turnaround'].map(t =>
   '<button role="tab" aria-selected="' + (t === winnerTab) + '" onclick="switchWinnerTab(\'' + t + '\')">' + t + '</button>'
  ).join('') + '</div>'

 if (winnerTab === 'Turnaround') {
  $('cards').innerHTML = tabs + '<section class="winGrid"><p class="winPending">Turnaround selection pending PO confirmation of catalyst trend requirements. Candidates are visible in Portfolio Universe.</p></section>'
  return
 }

 // Growth tab
 const cols = [
  { key: 'ipr', label: 'IPR' },
  { key: 'company', label: 'Company' },
  { key: 'sector', label: 'Sector' },
  { key: 'cap', label: 'Market Cap' },
  { key: 'bq', label: 'Business Quality' },
  { key: 'bp', label: 'Business Performance' },
  { key: 'catalysts', label: 'Growth Catalysts' },
  { key: 'battr', label: 'Business Attractiveness' },
  { key: 'pulse', label: 'Pulse' },
 ]

 const headers = cols.map(c => {
  const active = winnerSort.col === c.key
  const arrow = active ? (winnerSort.dir === 'asc' ? ' ↑' : ' ↓') : ''
  return '<th onclick="sortWinner(\'' + c.key + '\')" style="cursor:pointer">' + c.label + arrow + '</th>'
 }).join('')

 const filtered = applyWinnerSort(
  growthRows.filter(r => visible(r) && (!q || [r.company, r.ticker].some(s => normalize(s || '').includes(q)))),
  winnerSort,
 )

 const rows = filtered.map(r => {
  const iprCell = r.ipr !== null ? '<td>' + r.ipr + '</td>' : '<td class="missing">—</td>'
  const companyCell = '<td><a href="' + companyLink(r) + '">' + esc(r.company) + '</a><small>' + esc(r.ticker) + '</small></td>'
  const sectorCell = '<td>' + esc(r.sectorName || '—') + '<small>' + esc(r.bucket || '') + '</small></td>'
  const capCell = '<td>' + esc(r.cap || '—') + '</td>'
  const bqCell = r.machine !== null && Number.isFinite(r.machine) ? '<td>' + r.machine.toFixed(1) + '</td>' : '<td class="missing">—</td>'
  const bpCell = r.four !== null && Number.isFinite(r.four) ? '<td>' + r.four.toFixed(1) + '</td>' : '<td class="missing">—</td>'
  const catalystsCell = '<td>' + (r.spark ? momentumBar(r.company, r.spark) : '—') + '</td>'
  const battrCell = r.businessRank ? '<td><a href="' + companyLink(r) + '#business">' + r.businessRank + '</a></td>' : '<td class="missing">—</td>'
  const pulseCol = pulseCell(r)
  return '<tr>' + iprCell + companyCell + sectorCell + capCell + bqCell + bpCell + catalystsCell + battrCell + pulseCol + '</tr>'
 }).join('')

 const info = '<details class="winRules"><summary><small>ⓘ About this portfolio</small></summary><p><b>Growth</b> companies have MACHINE ≥ 6 and Four Cylinders ≥ 6 with confirmed Stage 2. Ranked by IPS (Investment Priority Score = weighted Live + Watch + Adverse signals). IPR is relative rank within this bucket. Business Attractiveness is Business Rank /610. Pulse is the monthly technical signal — Add (green), Hold (blue), Exit (red).</p></details>'

 $('cards').innerHTML = tabs + info + '<section class="winGrid"><header><h3>Growth Portfolio <span>' + eligible + '</span></h3></header>' +
  (filtered.length
   ? '<div tabindex="0"><table><thead><tr>' + headers + '</tr></thead><tbody>' + rows + '</tbody></table></div>'
   : '<p>' + (growthRows.length ? 'No matches.' : 'No Growth companies in this period.') + '</p>') +
  '</section>'
}

function toggleWinner(button) {
 const panel = button.parentElement.nextElementSibling
 if (!panel) return
 panel.hidden = !panel.hidden
 button.setAttribute('aria-expanded', String(!panel.hidden))
}
