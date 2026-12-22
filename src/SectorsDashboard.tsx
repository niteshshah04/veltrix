import { Fragment, useEffect, useMemo, useState } from 'react'
import { Box, Button, IconButton, Menu, MenuItem, Paper, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import TuneRoundedIcon from '@mui/icons-material/TuneRounded'
import { loadSectorData, type MarketCode, type ScannerRow, type SectorData, type SectorIndexRow, type SectorShareDay } from './api'

const sectorViews = ['Market Indices', 'Sector Ranking', 'Turnover A/D', 'Sector Turnover', 'Mutual Fund Flows', 'Relative Strength'] as const
type SectorView = typeof sectorViews[number]
const usSectorViews: SectorView[] = ['Market Indices', 'Sector Ranking', 'Turnover A/D', 'Sector Turnover', 'Relative Strength']
type Period = 'D' | 'W' | 'Both'
type IndexSortKey = 'name' | 'price' | 'change' | 'high' | 'rsi' | 'distance' | 'cross' | 'dailyPivot' | 'weeklyPivot' | 'rank'
type ChangeFilter = 'all' | 'positive' | 'negative' | 'strong-up' | 'strong-down'
type DistanceFilter = 'all' | 'above' | 'below' | 'near'
type CrossFilter = 'all' | 'bull' | 'bear' | 'active' | 'none' | 'short' | 'medium' | 'long'

function formatPct(value: number | null | undefined, digits = 2) {
  return value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(digits)}%`
}

function formatNumber(value: number | null | undefined, digits = 1) {
  return value == null ? '—' : value.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

function formatPrice(value: number | null | undefined, market: MarketCode) {
  if (value == null) return '—'
  const locale = market === 'US' ? 'en-US' : 'en-IN'
  const currency = market === 'US' ? '$' : '₹'
  const digits = market === 'US' ? 2 : 1
  return `${currency}${value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

function getEmaDistance(row: SectorIndexRow, period: number, weekly: boolean) {
  const price = row.exchangeClose ?? row.currentClose
  const average = row[`${weekly ? 'wEma' : 'ema'}${period}`]
  return price != null && typeof average === 'number' && average > 0 ? (price / average - 1) * 100 : null
}

function dayLabel(date: string) {
  const [, month, day] = date.split('-')
  return `${day}-${month}`
}

function getWatchlistSymbols(payload: unknown): Set<string> {
  if (Array.isArray(payload)) {
    return new Set(payload.map(item => typeof item === 'string' ? item : item && typeof item === 'object' && 'symbol' in item ? String(item.symbol) : '').filter(Boolean))
  }
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    for (const key of ['symbols', 'indices', 'watchlist', 'items']) {
      const value = record[key]
      if (Array.isArray(value)) return getWatchlistSymbols(value)
      if (value && typeof value === 'object') return getWatchlistSymbols(value)
    }
    return new Set(Object.entries(record).filter(([, value]) => value === true).map(([symbol]) => symbol))
  }
  return new Set()
}

function changeClass(value: number | null | undefined) {
  return value == null ? '' : value > 0 ? 'sector-positive' : value < 0 ? 'sector-negative' : ''
}

function SectorDataMessage({ message }: { message: string }) {
  return <Box className="sector-data-message" role="status">{message}</Box>
}

function IndexTable({
  rows,
  constituents,
  watchlist,
  watchlistError,
  market,
}: {
  rows: SectorIndexRow[]
  constituents: Record<string, string[]>
  watchlist: Set<string>
  watchlistError: string | null
  market: MarketCode
}) {
  const [period, setPeriod] = useState<Period>('D')
  const [mode, setMode] = useState<'table' | 'charts'>('table')
  const [compareMode, setCompareMode] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showRanks, setShowRanks] = useState(true)
  const [sortBy, setSortBy] = useState<IndexSortKey>('rsi')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [changeFilter, setChangeFilter] = useState<ChangeFilter>('all')
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilter>('all')
  const [emaPeriod, setEmaPeriod] = useState(20)
  const [crossFilter, setCrossFilter] = useState<CrossFilter>('all')
  const [changeMenuAnchor, setChangeMenuAnchor] = useState<HTMLElement | null>(null)
  const [emaMenuAnchor, setEmaMenuAnchor] = useState<HTMLElement | null>(null)
  const [crossMenuAnchor, setCrossMenuAnchor] = useState<HTMLElement | null>(null)

  const toggleIndex = (symbol: string) => {
    setSelected(current => current.includes(symbol) ? current.filter(item => item !== symbol) : [...current, symbol])
  }
  const sortHeader = (label: string, key: IndexSortKey) => <button type="button" className={`sector-sort-button ${sortBy === key ? 'is-sorted' : ''}`} onClick={() => {
    if (sortBy === key) setSortDirection(value => value === 'desc' ? 'asc' : 'desc')
    else { setSortBy(key); setSortDirection('desc') }
  }} aria-label={`Sort by ${label}`}>
    <span className="sector-sort-arrow">{sortBy === key ? sortDirection === 'desc' ? '↓' : '↑' : '↕'}</span>{label}
  </button>
  const activeFilters = changeFilter !== 'all' || distanceFilter !== 'all' || crossFilter !== 'all' || emaPeriod !== 20
  const clearFilters = () => { setChangeFilter('all'); setDistanceFilter('all'); setCrossFilter('all'); setEmaPeriod(20) }
  const displayRows = useMemo(() => {
    const filtered = rows.filter(row => {
      const change = period === 'W' ? row.chg1w : row.chg1d
      const distance = getEmaDistance(row, emaPeriod, period === 'W')
      const candles = row.emaCrossCandles
      if (changeFilter === 'positive' && !(change != null && change > 0)) return false
      if (changeFilter === 'negative' && !(change != null && change < 0)) return false
      if (changeFilter === 'strong-up' && !(change != null && change >= 1)) return false
      if (changeFilter === 'strong-down' && !(change != null && change <= -1)) return false
      if (distanceFilter === 'above' && !(distance != null && distance > 0)) return false
      if (distanceFilter === 'below' && !(distance != null && distance < 0)) return false
      if (distanceFilter === 'near' && !(distance != null && Math.abs(distance) <= 2)) return false
      if (crossFilter === 'bull' && row.emaCross !== 'bull') return false
      if (crossFilter === 'bear' && row.emaCross !== 'bear') return false
      if (crossFilter === 'active' && candles == null) return false
      if (crossFilter === 'none' && candles != null) return false
      if (crossFilter === 'short' && !(candles != null && candles <= 5)) return false
      if (crossFilter === 'medium' && !(candles != null && candles >= 6 && candles <= 20)) return false
      if (crossFilter === 'long' && !(candles != null && candles > 20)) return false
      return true
    })
    const valueFor = (row: SectorIndexRow): number | string | null => {
      switch (sortBy) {
        case 'name': return row.displayName || row.symbol
        case 'price': return row.exchangeClose ?? row.currentClose
        case 'change': return period === 'W' ? row.chg1w : row.chg1d
        case 'high': return row.w52HighDist
        case 'rsi': return period === 'W' ? row.wRsi : row.rsi
        case 'distance': return getEmaDistance(row, emaPeriod, period === 'W')
        case 'cross': return row.emaCrossCandles
        case 'dailyPivot': return row.dailyZone
        case 'weeklyPivot': return row.weeklyZone
        case 'rank': return row.rsRankT0
      }
    }
    return filtered.sort((a, b) => {
      const left = valueFor(a)
      const right = valueFor(b)
      const comparison = typeof left === 'string' && typeof right === 'string'
        ? left.localeCompare(right)
        : (typeof left === 'number' ? left : -Infinity) - (typeof right === 'number' ? right : -Infinity)
      return sortDirection === 'desc' ? -comparison : comparison
    })
  }, [rows, period, changeFilter, distanceFilter, emaPeriod, crossFilter, sortBy, sortDirection])

  return <Paper variant="outlined" className="sector-panel">
    <Box className="sector-panel-heading">
      <Box><Typography className="sector-eyebrow">▤ &nbsp; INDICES</Typography><Typography variant="h5" className="sector-panel-title">{market === 'US' ? 'Market indices' : 'Sectoral indices'}</Typography></Box>
      <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, value) => value && setMode(value)} className="sector-table-mode">
        <ToggleButton value="table">▦ &nbsp; Table</ToggleButton><ToggleButton value="charts">⊞ &nbsp; Charts</ToggleButton>
      </ToggleButtonGroup>
    </Box>

    <Box className="sector-index-controls">
      <ToggleButtonGroup exclusive size="small" value={period} onChange={(_, value) => value && setPeriod(value)}>
        <ToggleButton value="D">Daily</ToggleButton><ToggleButton value="W">Weekly</ToggleButton><ToggleButton value="Both">Both</ToggleButton>
      </ToggleButtonGroup>
      <Button variant={compareMode ? 'contained' : 'outlined'} onClick={() => setCompareMode(value => !value)}>⌁ &nbsp; Compare indices</Button>
      <Button variant="outlined" className="sector-columns-button" onClick={() => setShowRanks(value => !value)}>Columns</Button>
      {activeFilters && <Button variant="text" className="sector-clear-filters" onClick={clearFilters}>Clear filters</Button>}
      <span className="sector-control-spacer" />
      <Typography className="sector-data-date">{rows.length ? `${displayRows.length} of ${rows.length} indices` : ''}</Typography>
    </Box>

    {watchlistError && <SectorDataMessage message={`Index watchlist: ${watchlistError}. Index data is still available below.`} />}
    {compareMode && <Box className="sector-compare-strip"><strong>Compare indices</strong><span>Select index rows to compare them.</span>{selected.map(symbol => <button key={symbol} onClick={() => toggleIndex(symbol)}>{symbol} ×</button>)}</Box>}

    {mode === 'charts' ? <Box className="index-chart-list">
      {displayRows.map(row => {
        const value = period === 'W' ? row.chg1w : row.chg1d
        const magnitude = Math.min(100, Math.abs(value ?? 0) * 10)
        return <Box className="index-chart-row" key={row.symbol}>
          <Typography>{row.displayName || row.symbol}</Typography><Box className="index-change-track"><span className={value != null && value < 0 ? 'index-change-bar negative' : 'index-change-bar'} style={{ width: `${magnitude}%` }} /></Box><strong className={changeClass(value)}>{formatPct(value)}</strong>
        </Box>
      })}
    </Box> : <Box className="sector-table-scroll">
      <table className="sector-index-table">
        <colgroup><col className="idx-col-watch" /><col className="idx-col-number" /><col className="idx-col-name" /><col className="idx-col-price" /><col className="idx-col-change" /><col className="idx-col-high" /><col className="idx-col-rsi" /><col className="idx-col-emas" /><col className="idx-col-distance" /><col className="idx-col-cross" /><col className="idx-col-pivot" /><col className="idx-col-pivot" />{showRanks && <col className="idx-col-ranks" />}</colgroup>
        <thead><tr>
          <th className="index-watch-col"><Tooltip title={watchlistError || 'Index watchlist'}><span>Ⓦ</span></Tooltip></th><th>#</th><th>{sortHeader('INDEX', 'name')}</th><th>{sortHeader('PRICE', 'price')}</th>
          <th><Box className="sector-table-head-controls">{sortHeader('% CHG', 'change')}<button type="button" className={`sector-header-filter ${changeFilter !== 'all' ? 'filter-active' : ''}`} onClick={event => setChangeMenuAnchor(event.currentTarget)}>{period === 'W' ? '1W' : '1D'}⌄</button></Box></th>
          <th>{sortHeader('52W HIGH', 'high')}</th><th>{sortHeader('RSI', 'rsi')}</th><th>EMAS</th>
          <th><Box className="sector-table-head-controls">{sortHeader('% FROM', 'distance')}<button type="button" className={`sector-header-filter ${distanceFilter !== 'all' || emaPeriod !== 20 ? 'filter-active' : ''}`} onClick={event => setEmaMenuAnchor(event.currentTarget)}>{emaPeriod}EMA⌄</button></Box></th>
          <th><Box className="sector-table-head-controls">{sortHeader('EMA CROSS', 'cross')}<Tooltip title="Filter EMA crosses"><IconButton size="small" className={`sector-cross-filter-button ${crossFilter !== 'all' ? 'filter-active' : ''}`} onClick={event => setCrossMenuAnchor(event.currentTarget)}><TuneRoundedIcon /></IconButton></Tooltip></Box><small>10×20</small></th>
          <th>{sortHeader('D-PIVOT', 'dailyPivot')}</th><th>{sortHeader('W-PIVOT', 'weeklyPivot')}</th>{showRanks && <th>{sortHeader('RS RANK HISTORY', 'rank')}<small>T-30 &nbsp; T-15 &nbsp; T-5 &nbsp; T0</small></th>}
        </tr></thead>
        <tbody>{displayRows.map((row, index) => {
          const change = period === 'W' ? row.chg1w : row.chg1d
          const rsi = period === 'W' ? row.wRsi : row.rsi
          const above = period === 'W'
            ? [row.wAboveEma10, row.wAboveEma20, row.wAboveEma50, row.wAboveEma200]
            : [row.aboveEma10, row.aboveEma20, row.aboveEma50, row.aboveEma200]
          const emaLabels = [10, 20, 50, 200]
          const members = constituents[row.symbol] ?? []
          return <Fragment key={row.symbol}>
            <tr key={row.symbol} className={`${compareMode && selected.includes(row.symbol) ? 'index-selected' : ''} ${expanded === row.symbol ? 'index-expanded' : ''}`} onClick={() => compareMode ? toggleIndex(row.symbol) : setExpanded(current => current === row.symbol ? null : row.symbol)}>
              <td className="index-watch-col"><Tooltip title={watchlistError || (watchlist.has(row.symbol) ? 'In your index watchlist' : 'Not in your index watchlist')}><span className={watchlist.has(row.symbol) ? 'watch-on' : 'watch-off'}>{watchlist.has(row.symbol) ? '●' : '○'}</span></Tooltip></td>
              <td className="index-row-number">{index + 1}</td><td className="index-name-cell"><span className="index-symbol-glyph">▥</span><strong>{row.displayName || row.symbol}</strong></td>
              <td>{formatPrice(row.exchangeClose ?? row.currentClose, market)}</td><td><span className={`index-change-pill ${changeClass(change)}`}>{formatPct(change)}</span>{period === 'Both' && <small className="index-secondary-value">W {formatPct(row.chg1w)}</small>}</td>
              <td>{formatPct(row.w52HighDist)}</td><td>{formatNumber(rsi, 1)}</td>
              <td><Stack direction="row" spacing={0.4} className="index-ema-tags">{emaLabels.map((label, tagIndex) => <span key={label} className={`ema-tag ${above[tagIndex] ? '' : 'ema-tag--off'}`}>{label}</span>)}</Stack></td>
              <td>{formatPct(getEmaDistance(row, emaPeriod, period === 'W'), 1)}</td><td><span className={`index-cross ${row.emaCross === 'bull' ? 'bull' : ''}`}>{row.emaCrossCandles == null ? '—' : `${row.emaCrossCandles} days`}</span></td><td>{row.dailyZone ?? '—'}</td><td>{row.weeklyZone ?? '—'}</td>
              {showRanks && <td><span className="rank-history">{[row.rsRankT30, row.rsRankT15, row.rsRankT5, row.rsRankT0].map((rank, rankIndex) => <span key={rankIndex} className={rank != null && rank >= 80 ? 'rank-high' : rank != null && rank <= 20 ? 'rank-low' : ''}>{rank ?? '—'}</span>)}</span></td>}
            </tr>
            {expanded === row.symbol && <tr key={`${row.symbol}-constituents`} className="constituent-row"><td colSpan={showRanks ? 13 : 12}><strong>{row.displayName || row.symbol} constituents ({members.length})</strong>{members.length ? <span className="constituent-symbols">{members.map(symbol => <span key={symbol}>{symbol}</span>)}</span> : <span className="constituent-empty">No constituent list available for this index.</span>}</td></tr>}
          </Fragment>
        })}</tbody>
      </table>
    </Box>}
    <Menu anchorEl={changeMenuAnchor} open={Boolean(changeMenuAnchor)} onClose={() => setChangeMenuAnchor(null)}>
      <MenuItem selected={changeFilter === 'all'} onClick={() => { setChangeFilter('all'); setChangeMenuAnchor(null) }}>Any change</MenuItem>
      <MenuItem selected={changeFilter === 'positive'} onClick={() => { setChangeFilter('positive'); setChangeMenuAnchor(null) }}>Gainers</MenuItem>
      <MenuItem selected={changeFilter === 'negative'} onClick={() => { setChangeFilter('negative'); setChangeMenuAnchor(null) }}>Losers</MenuItem>
      <MenuItem selected={changeFilter === 'strong-up'} onClick={() => { setChangeFilter('strong-up'); setChangeMenuAnchor(null) }}>At least +1%</MenuItem>
      <MenuItem selected={changeFilter === 'strong-down'} onClick={() => { setChangeFilter('strong-down'); setChangeMenuAnchor(null) }}>At most −1%</MenuItem>
    </Menu>
    <Menu anchorEl={emaMenuAnchor} open={Boolean(emaMenuAnchor)} onClose={() => setEmaMenuAnchor(null)}>
      <MenuItem disabled>Distance from EMA</MenuItem>
      {[10, 20, 50, 200].map(value => <MenuItem key={value} selected={emaPeriod === value} onClick={() => { setEmaPeriod(value); setEmaMenuAnchor(null) }}>{value} EMA</MenuItem>)}
      <MenuItem divider disabled>Distance filter</MenuItem>
      <MenuItem selected={distanceFilter === 'all'} onClick={() => { setDistanceFilter('all'); setEmaMenuAnchor(null) }}>Any distance</MenuItem>
      <MenuItem selected={distanceFilter === 'above'} onClick={() => { setDistanceFilter('above'); setEmaMenuAnchor(null) }}>Above EMA</MenuItem>
      <MenuItem selected={distanceFilter === 'below'} onClick={() => { setDistanceFilter('below'); setEmaMenuAnchor(null) }}>Below EMA</MenuItem>
      <MenuItem selected={distanceFilter === 'near'} onClick={() => { setDistanceFilter('near'); setEmaMenuAnchor(null) }}>Within ±2%</MenuItem>
    </Menu>
    <Menu anchorEl={crossMenuAnchor} open={Boolean(crossMenuAnchor)} onClose={() => setCrossMenuAnchor(null)}>
      <MenuItem selected={crossFilter === 'all'} onClick={() => { setCrossFilter('all'); setCrossMenuAnchor(null) }}>Any EMA cross</MenuItem>
      <MenuItem selected={crossFilter === 'bull'} onClick={() => { setCrossFilter('bull'); setCrossMenuAnchor(null) }}>Bullish cross</MenuItem>
      <MenuItem selected={crossFilter === 'bear'} onClick={() => { setCrossFilter('bear'); setCrossMenuAnchor(null) }}>Bearish cross</MenuItem>
      <MenuItem selected={crossFilter === 'active'} onClick={() => { setCrossFilter('active'); setCrossMenuAnchor(null) }}>Has a cross</MenuItem>
      <MenuItem selected={crossFilter === 'none'} onClick={() => { setCrossFilter('none'); setCrossMenuAnchor(null) }}>No recent cross</MenuItem>
      <MenuItem selected={crossFilter === 'short'} onClick={() => { setCrossFilter('short'); setCrossMenuAnchor(null) }}>Cross within 5 days</MenuItem>
      <MenuItem selected={crossFilter === 'medium'} onClick={() => { setCrossFilter('medium'); setCrossMenuAnchor(null) }}>Cross 6–20 days ago</MenuItem>
      <MenuItem selected={crossFilter === 'long'} onClick={() => { setCrossFilter('long'); setCrossMenuAnchor(null) }}>Cross over 20 days ago</MenuItem>
    </Menu>
    {compareMode && selected.length > 0 && <Box className="index-compare-values">{selected.map(symbol => {
      const row = rows.find(item => item.symbol === symbol)
      return row ? <span key={symbol}><b>{row.displayName || symbol}</b> {formatPct(period === 'W' ? row.chg1w : row.chg1d)}</span> : null
    })}</Box>}
  </Paper>
}

type SectorAggregate = {
  name: string
  stocks: ScannerRow[]
  dailyChange: number | null
  weeklyChange: number | null
  advancesD: number
  declinesD: number
  advancesW: number
  declinesW: number
  avgRsi: number | null
  above20Pct: number | null
  leaders: ScannerRow[]
}

function buildSectorAggregates(rows: ScannerRow[], sectorNames: string[]): SectorAggregate[] {
  const groups = new Map<string, ScannerRow[]>()
  for (const row of rows) {
    if (!row.sector) continue
    groups.set(row.sector, [...(groups.get(row.sector) ?? []), row])
  }
  return sectorNames.map(name => {
    const stocks = groups.get(name) ?? []
    const avg = (values: Array<number | null>) => {
      const finite = values.filter((value): value is number => value != null && Number.isFinite(value))
      return finite.length ? finite.reduce((sum, value) => sum + value, 0) / finite.length : null
    }
    return {
      name,
      stocks,
      dailyChange: avg(stocks.map(row => row.chg1d)),
      weeklyChange: avg(stocks.map(row => row.chg1w)),
      advancesD: stocks.filter(row => (row.chg1d ?? 0) > 0).length,
      declinesD: stocks.filter(row => (row.chg1d ?? 0) < 0).length,
      advancesW: stocks.filter(row => (row.chg1w ?? 0) > 0).length,
      declinesW: stocks.filter(row => (row.chg1w ?? 0) < 0).length,
      avgRsi: avg(stocks.map(row => row.rsi)),
      above20Pct: stocks.length ? stocks.filter(row => row.aboveEma20).length / stocks.length * 100 : null,
      leaders: [...stocks].sort((a, b) => (b.chg1d ?? -Infinity) - (a.chg1d ?? -Infinity)).slice(0, 3),
    }
  })
}

function SectorRanking({ data, scannerRows }: { data: SectorData; scannerRows: ScannerRow[] }) {
  const [period, setPeriod] = useState<'D' | 'W'>('D')
  const history = data.shareHistory.data ?? []
  const latestShare = history[0]?.sectors ?? {}
  const previousWeekShare = history[Math.min(5, history.length - 1)]?.sectors ?? {}
  const names = [...new Set([
    ...Object.keys(latestShare),
    ...Object.keys(data.cmf.data?.sectors ?? {}),
    ...scannerRows.map(row => row.sector).filter(Boolean),
  ])]
  const aggregates = buildSectorAggregates(scannerRows, names)
  const ranked = [...aggregates].sort((a, b) => (period === 'D' ? b.dailyChange ?? -Infinity : b.weeklyChange ?? -Infinity) - (period === 'D' ? a.dailyChange ?? -Infinity : a.weeklyChange ?? -Infinity))

  return <Paper variant="outlined" className="sector-panel">
    <Box className="sector-ranking-heading"><Box><Typography className="sector-eyebrow">▤ &nbsp; MONEY FLOW</Typography><Typography variant="h5" className="sector-panel-title">Sector ranking</Typography></Box><Typography>Most recent trading day</Typography></Box>
    <Box className="sector-ranking-controls"><ToggleButtonGroup exclusive size="small" value={period} onChange={(_, value) => value && setPeriod(value)}><ToggleButton value="D">Daily</ToggleButton><ToggleButton value="W">Weekly</ToggleButton></ToggleButtonGroup><Typography>Turnover amount is not included in the supplied APIs; turnover share is shown instead.</Typography></Box>
    {data.cmf.error && <SectorDataMessage message={`CMF data unavailable: ${data.cmf.error}`} />}
    {data.shareHistory.error && <SectorDataMessage message={`Turnover share data unavailable: ${data.shareHistory.error}`} />}
    <Box className="sector-table-scroll"><table className="sector-ranking-table"><colgroup><col className="ranking-col-sector" /><col className="ranking-col-count" /><col className="ranking-col-share" /><col className="ranking-col-change" /><col className="ranking-col-delta" /><col className="ranking-col-ad" /><col className="ranking-col-cmf" /><col className="ranking-col-rsi" /><col className="ranking-col-ema" /><col className="ranking-col-leaders" /></colgroup>
      <thead><tr><th>SECTOR</th><th>STOCKS #</th><th>TURNOVER SHARE</th><th>% CHANGE <small>{period}</small></th><th>Δ SHARE (PT) <small>{period}</small></th><th>A/D NET <small>{period}</small></th><th>CHAIKIN MONEY FLOW (20D)</th><th>AVG RSI</th><th>% &gt; 20EMA</th><th>LEADERS</th></tr></thead>
      <tbody>{ranked.map(row => {
        const share = latestShare[row.name]
        const flow = data.cmf.data?.sectors[row.name]
        const shareDelta = period === 'D'
          ? share?.shareChangePts1d
          : share && previousWeekShare[row.name] ? share.shareTodayPct - previousWeekShare[row.name].shareTodayPct : undefined
        const advances = period === 'D' ? row.advancesD : row.advancesW
        const declines = period === 'D' ? row.declinesD : row.declinesW
        const change = period === 'D' ? row.dailyChange : row.weeklyChange
        return <tr key={row.name}>
          <td className="sector-row-name">{row.name}</td><td>{row.stocks.length || '—'}</td><td>{share ? `${share.shareTodayPct.toFixed(2)}%` : '—'}</td><td className={changeClass(change)}>{formatPct(change)}</td>
          <td className={changeClass(shareDelta)}>{shareDelta == null ? '—' : `${shareDelta > 0 ? '+' : ''}${shareDelta.toFixed(2)}`}</td>
          <td className="sector-ad-cell"><span className="sector-positive">{advances}</span><span> / </span><span className="sector-negative">{declines}</span><small>net {advances - declines > 0 ? '+' : ''}{advances - declines}</small></td>
          <td><span className={`flow-badge flow-${(flow?.trend ?? 'neutral').toLowerCase()}`}>{flow?.trend ?? '—'}</span></td><td>{row.avgRsi == null ? '—' : row.avgRsi.toFixed(0)}</td><td>{row.above20Pct == null ? '—' : `${row.above20Pct.toFixed(0)}%`}</td><td className="sector-leaders">{row.leaders.length ? row.leaders.map(stock => stock.symbol).join(', ') : '—'}</td>
        </tr>
      })}</tbody>
    </table></Box>
  </Paper>
}

function sectorNamesFromHistory(history: SectorShareDay[]) {
  return [...new Set(history.flatMap(day => Object.keys(day.sectors)))].sort((a, b) => {
    const first = history[0]?.sectors[a]?.shareTodayPct ?? 0
    const second = history[0]?.sectors[b]?.shareTodayPct ?? 0
    return second - first
  })
}

function heatStrength(value: number) {
  return Math.min(0.96, 0.58 + Math.abs(value) * 0.16)
}

function heatColor(value: number | undefined) {
  if (value == null || value === 0) return '#f5f8f6'
  const strength = heatStrength(value)
  return value > 0 ? `rgba(8, 126, 98, ${strength})` : `rgba(190, 58, 76, ${strength})`
}

function heatTextColor(value: number | undefined) {
  if (value == null || value === 0) return '#17221e'
  const strength = heatStrength(value)
  const base = value > 0 ? [8, 126, 98] : [190, 58, 76]
  const luminance = base.map(channel => {
    const blended = (channel * strength + 255 * (1 - strength)) / 255
    return blended <= 0.04045 ? blended / 12.92 : ((blended + 0.055) / 1.055) ** 2.4
  }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
  return luminance < 0.179 ? '#ffffff' : '#17221e'
}

function TurnoverHeatmap({ history, mode, scannerRows }: { history: SectorShareDay[]; mode: 'ad' | 'turnover'; scannerRows: ScannerRow[] }) {
  const names = sectorNamesFromHistory(history)
  const lastFive = history.slice(0, 5)
  const currentAd = mode === 'ad'
    ? buildSectorAggregates(scannerRows, [...new Set(scannerRows.map(row => row.sector).filter(Boolean))]).sort((a, b) => (b.advancesD - b.declinesD) - (a.advancesD - a.declinesD))
    : []
  const label = mode === 'ad' ? 'Daily change in sector turnover share (percentage points)' : 'Sector share of total turnover, by session'
  return <Paper variant="outlined" className="sector-panel sector-heatmap-panel">
    <Box className="sector-ranking-heading"><Box><Typography className="sector-eyebrow">▤ &nbsp; MONEY FLOW</Typography><Typography variant="h5" className="sector-panel-title">{mode === 'ad' ? 'Advance/decline net flow' : 'Turnover vs own history'}</Typography></Box><Typography>{mode === 'ad' ? 'Latest A/D uses the scanner snapshot; the 15-session grid below shows turnover-share changes.' : 'Sector share of market turnover over the last 15 sessions.'}</Typography></Box>
    {mode === 'ad' && <Box className="sector-ad-summary-wrap"><Typography className="sector-section-label">LATEST STOCK ADVANCE / DECLINE</Typography>{scannerRows.length ? <Box className="sector-table-scroll"><table className="sector-ad-summary"><thead><tr><th>SECTOR</th><th>STOCKS</th><th>ADVANCES</th><th>DECLINES</th><th>A/D NET</th><th>AVG 1D CHANGE</th></tr></thead><tbody>{currentAd.map(row => <tr key={row.name}><td>{row.name}</td><td>{row.stocks.length}</td><td className="sector-positive">{row.advancesD}</td><td className="sector-negative">{row.declinesD}</td><td className={changeClass(row.advancesD - row.declinesD)}>{row.advancesD - row.declinesD > 0 ? '+' : ''}{row.advancesD - row.declinesD}</td><td className={changeClass(row.dailyChange)}>{formatPct(row.dailyChange)}</td></tr>)}</tbody></table></Box> : <SectorDataMessage message="Stock advance/decline data is loading." />}</Box>}
    <Box className="sector-heat-legend"><span>{label}</span><span><i className="legend-red" /> Decreasing <i className="legend-green" /> Increasing</span></Box>
    {history.length === 0 ? <SectorDataMessage message="No sector-share history is available." /> : <Box className="sector-table-scroll"><table className="sector-heatmap-table"><thead><tr><th className="heatmap-sector-heading">SECTOR</th>{mode === 'ad' && <th className="heatmap-summary-heading">5D NET</th>}{history.map(day => <th key={day.date}>{dayLabel(day.date)}</th>)}</tr></thead><tbody>
      {names.map(name => {
        const fiveDayNet = lastFive.reduce((sum, day) => sum + (day.sectors[name]?.shareChangePts1d ?? 0), 0)
        return <tr key={name}><th className="heatmap-sector-name">{name}</th>{mode === 'ad' && <td className={`heatmap-summary ${changeClass(fiveDayNet)}`}>{fiveDayNet > 0 ? '+' : ''}{fiveDayNet.toFixed(2)}</td>}{history.map(day => {
          const point = day.sectors[name]
          const value = point?.shareChangePts1d
          const display = mode === 'ad' ? value : point?.shareTodayPct
          return <td key={day.date} className="heat-cell" style={{ backgroundColor: heatColor(value), color: heatTextColor(value) }} title={`${name}, ${day.date}: turnover share ${point?.shareTodayPct.toFixed(2) ?? '—'}%, change ${value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)} pts`}`}>
            {display == null ? '—' : mode === 'ad' ? `${display > 0 ? '+' : ''}${display.toFixed(1)}` : `${display.toFixed(1)}%`}
          </td>
        })}</tr>
      })}
    </tbody></table></Box>}
  </Paper>
}

function MutualFundFlows({ data }: { data: SectorData }) {
  const flows = data.cmf.data?.sectors ?? {}
  const distribution = Object.values(flows).reduce((result, flow) => {
    const trend = flow.trend.toLowerCase()
    result[trend] = (result[trend] ?? 0) + 1
    return result
  }, {} as Record<string, number>)
  return <Paper variant="outlined" className="sector-panel sector-empty-panel">
    <Typography className="sector-eyebrow">▤ &nbsp; MONEY FLOW</Typography><Typography variant="h5" className="sector-panel-title">Mutual fund flows</Typography>
    <Box className="sector-empty-state"><Typography variant="h6">Mutual fund flow data isn’t available from the supplied endpoints.</Typography><Typography>The current API set includes sector Chaikin Money Flow, turnover-share history, index metrics and index constituents. It does not include fund holdings, net buying, fresh entries or exits, so those values can’t be shown accurately.</Typography>
      {data.cmf.data && <Box className="cmf-summary"><strong>Available sector CMF snapshot · {data.cmf.data.date}</strong><Stack direction="row" className="cmf-summary-items">{Object.entries(distribution).sort((a, b) => b[1] - a[1]).map(([trend, count]) => <span key={trend} className={`flow-badge flow-${trend}`}>{trend}: {count}</span>)}</Stack></Box>}
      {data.cmf.error && <SectorDataMessage message={`Sector CMF data unavailable: ${data.cmf.error}`} />}
    </Box>
  </Paper>
}

function RelativeStrength({ rows }: { rows: SectorIndexRow[] }) {
  const ranked = [...rows].filter(row => row.rsRankT0 != null).sort((a, b) => (b.rsRankT0 ?? 0) - (a.rsRankT0 ?? 0))
  return <Paper variant="outlined" className="sector-panel sector-rs-panel">
    <Typography className="sector-eyebrow">▤ &nbsp; RELATIVE STRENGTH</Typography><Typography variant="h5" className="sector-panel-title">Relative-strength leadership</Typography>
    <Box className="rs-legend"><span><i className="rs-current" /> T-0 (today)</span><span><i className="rs-prior" /> T-5 (5 sessions ago)</span><span className="rs-caption">Average RS rank by index, today (T-0) vs 5 sessions ago (T-5), sorted by T-0</span></Box>
    <Box className="rs-chart-list">{ranked.map(row => <Box className="rs-chart-row" key={row.symbol}><Typography>{row.displayName || row.symbol}</Typography><Box className="rs-bars"><span className="rs-bar rs-bar-current" style={{ width: `${row.rsRankT0 ?? 0}%` }} /><span className="rs-bar rs-bar-prior" style={{ width: `${row.rsRankT5 ?? 0}%` }} /></Box><strong>{row.rsRankT0}</strong></Box>)}</Box>
  </Paper>
}

export default function SectorsDashboard({ scannerRows, scannerLoading, market }: { scannerRows: ScannerRow[]; scannerLoading: boolean; market: MarketCode }) {
  const [activeView, setActiveView] = useState<SectorView>('Market Indices')
  const [data, setData] = useState<SectorData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError(null)
    setData(null)
    loadSectorData(controller.signal, market)
      .then(result => {
        setData(result)
        const requiredErrors = [result.indices.error, result.constituents.error, result.cmf.error, result.shareHistory.error].filter(Boolean)
        setLoadError(requiredErrors.length === 4 ? 'Could not load sector data from the configured API proxy.' : null)
      })
      .catch(error => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Could not load sector data')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [market])

  useEffect(() => {
    if (market === 'US' && activeView === 'Mutual Fund Flows') setActiveView('Sector Ranking')
  }, [market, activeView])

  const indexRows = data?.indices.data ?? []
  const constituents = data?.constituents.data ?? {}
  const watchlist = getWatchlistSymbols(data?.watchlist.data)
  const history = data?.shareHistory.data ?? []
  const views = market === 'US' ? usSectorViews : sectorViews

  return <Box className="sectors-dashboard">
    <Paper variant="outlined" className="sector-subnav"><Stack direction="row" className="sector-subnav-list">{views.map(view => <Button key={view} variant={activeView === view ? 'contained' : 'outlined'} className={activeView === view ? 'sector-subtab active' : 'sector-subtab'} onClick={() => setActiveView(view)}>{view}</Button>)}</Stack></Paper>
    {loading && <SectorDataMessage message="Loading sector indices, money flow and turnover history…" />}
    {loadError && <SectorDataMessage message={loadError} />}
    {activeView === 'Market Indices' && data?.indices.error && <SectorDataMessage message={`Sector indices unavailable: ${data.indices.error}`} />}
    {activeView === 'Market Indices' && <IndexTable rows={indexRows} constituents={constituents} watchlist={watchlist} watchlistError={data?.watchlist.error ?? null} market={market} />}
    {activeView === 'Sector Ranking' && (data ? <SectorRanking data={data} scannerRows={scannerRows} /> : <SectorDataMessage message={scannerLoading ? 'Loading stock data…' : 'Sector ranking is not available.'} />)}
    {activeView === 'Turnover A/D' && data?.shareHistory.error && <SectorDataMessage message={`Sector turnover history unavailable: ${data.shareHistory.error}`} />}
    {activeView === 'Turnover A/D' && <TurnoverHeatmap history={history} mode="ad" scannerRows={scannerRows} />}
    {activeView === 'Sector Turnover' && data?.shareHistory.error && <SectorDataMessage message={`Sector turnover history unavailable: ${data.shareHistory.error}`} />}
    {activeView === 'Sector Turnover' && <TurnoverHeatmap history={history} mode="turnover" scannerRows={scannerRows} />}
    {activeView === 'Mutual Fund Flows' && data && <MutualFundFlows data={data} />}
    {activeView === 'Relative Strength' && data?.indices.error && <SectorDataMessage message={`Relative strength unavailable: ${data.indices.error}`} />}
    {activeView === 'Relative Strength' && <RelativeStrength rows={indexRows} />}
  </Box>
}
