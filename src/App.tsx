import { useEffect, useMemo, useRef, useState } from 'react'
import { loadMarketData, type MarketCode, type ScannerRow } from './api'
import {
  AppBar, Avatar, Box, Button, Chip, CircularProgress, CssBaseline, IconButton, InputAdornment,
  Menu, MenuItem, Paper, Skeleton, Stack, Tab, Tabs, TextField, ThemeProvider,
  ToggleButton, ToggleButtonGroup, Toolbar, Tooltip, Typography, createTheme,
} from '@mui/material'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded'
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded'
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded'
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined'
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded'
import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import BookmarkBorderRoundedIcon from '@mui/icons-material/BookmarkBorderRounded'
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded'
import TuneRoundedIcon from '@mui/icons-material/TuneRounded'
import ViewColumnOutlinedIcon from '@mui/icons-material/ViewColumnOutlined'
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined'
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded'
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded'
import BarChartRoundedIcon from '@mui/icons-material/BarChartRounded'
import SectorsDashboard from './SectorsDashboard'
import StockChartModal from './StockChartModal'
import './style.css'

const theme = createTheme({
  palette: { primary: { main: '#173b57', dark: '#102b40', light: '#eaf3f5' }, background: { default: '#f4f7f5', paper: '#fff' }, text: { primary: '#18231f', secondary: '#667871' } },
  typography: { fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', fontSize: 13, body1: { fontSize: '0.8125rem' }, body2: { fontSize: '0.75rem' }, button: { fontSize: '0.75rem', textTransform: 'none', fontWeight: 700 } },
  shape: { borderRadius: 9 },
})

const recommendations = ['EMAs Aligned', 'EMAs Converge', 'RSI > MA', 'RS Leaders', 'Breakout stocks', 'Crossed Pivot', 'IPO stocks', 'Segment', 'Fractal Breakout', '♠ 3 Patti', 'Veltrix Filter']

type StockSortKey = 'marketCapCr' | 'symbol' | 'sector' | 'price' | 'chg1d' | 'rsi' | 'volRatio1d9d' | 'gapPct' | 'w52HighDist' | 'emas' | 'emaDistPct' | 'emaCrossCandles' | 'dailyZone' | 'weeklyZone' | 'breakoutGain' | 'stage2Score' | 'rsSwing' | 'rsRankT0'
type StockFilterKey = 'ticker' | 'marketCap' | 'sector' | 'price' | 'change' | 'rsi' | 'volume' | 'gap' | 'high' | 'emas' | 'distance' | 'cross' | 'dailyPivot' | 'weeklyPivot' | 'breakout' | 'stage2' | 'rs' | 'rsRank'
type StockColumnFilters = Partial<Record<Exclude<StockFilterKey, 'marketCap' | 'sector'>, string>>

const stockFilterOptions: Record<Exclude<StockFilterKey, 'marketCap' | 'sector'>, { value: string; label: string }[]> = {
  ticker: [{ value: 'all', label: 'All tickers' }, { value: 'a-f', label: 'Starts A–F' }, { value: 'g-l', label: 'Starts G–L' }, { value: 'm-r', label: 'Starts M–R' }, { value: 's-z', label: 'Starts S–Z' }],
  price: [{ value: 'all', label: 'Any price' }, { value: 'under-100', label: 'Below ₹100' }, { value: '100-1000', label: '₹100 to ₹1,000' }, { value: 'over-1000', label: 'Above ₹1,000' }],
  change: [{ value: 'all', label: 'Any change' }, { value: 'gainers', label: 'Positive' }, { value: 'losers', label: 'Negative' }, { value: 'up-1', label: 'At least +1%' }, { value: 'down-1', label: 'At most −1%' }],
  rsi: [{ value: 'all', label: 'Any RSI' }, { value: 'over-60', label: 'Above 60' }, { value: 'over-70', label: 'Above 70' }, { value: 'under-40', label: 'Below 40' }, { value: 'under-30', label: 'Below 30' }],
  volume: [{ value: 'all', label: 'Any volume' }, { value: 'over-1', label: 'At least 1×' }, { value: 'over-2', label: 'At least 2×' }, { value: 'over-5', label: 'At least 5×' }],
  gap: [{ value: 'all', label: 'Any gap' }, { value: 'positive', label: 'Positive gap' }, { value: 'negative', label: 'Negative gap' }, { value: 'large', label: 'At least ±2%' }],
  high: [{ value: 'all', label: 'Any distance' }, { value: 'near-2', label: 'Within 2% of high' }, { value: 'near-5', label: 'Within 5% of high' }, { value: 'below-10', label: 'At least 10% below' }],
  emas: [{ value: 'all', label: 'Any EMA status' }, { value: 'all-above', label: 'Above all EMAs' }, { value: 'above-20', label: 'Above 20 EMA' }, { value: 'below-20', label: 'Below 20 EMA' }],
  distance: [{ value: 'all', label: 'Any distance' }, { value: 'above', label: 'Above 20 EMA' }, { value: 'below', label: 'Below 20 EMA' }, { value: 'near', label: 'Within ±2% of 20 EMA' }],
  cross: [{ value: 'all', label: 'Any EMA cross' }, { value: 'bull', label: 'Bullish cross' }, { value: 'bear', label: 'Bearish cross' }, { value: 'recent', label: 'Crossed within 5 days' }, { value: 'none', label: 'No recent cross' }],
  dailyPivot: [{ value: 'all', label: 'Any daily pivot' }, { value: 'present', label: 'Pivot available' }, { value: 'R1', label: 'R1' }, { value: 'R2', label: 'R2' }, { value: 'Above Pivot', label: 'Above Pivot' }, { value: 'Near Pivot', label: 'Near Pivot' }],
  weeklyPivot: [{ value: 'all', label: 'Any weekly pivot' }, { value: 'present', label: 'Pivot available' }, { value: 'R1', label: 'R1' }, { value: 'R2', label: 'R2' }, { value: 'Above Pivot', label: 'Above Pivot' }, { value: 'Near Pivot', label: 'Near Pivot' }],
  breakout: [{ value: 'all', label: 'Any breakout' }, { value: 'present', label: 'Breakout available' }, { value: 'none', label: 'No breakout data' }, { value: 'over-5', label: 'At least +5%' }, { value: 'over-10', label: 'At least +10%' }],
  stage2: [{ value: 'all', label: 'Any Stage 2 score' }, { value: 'over-0', label: 'Score above 0' }, { value: 'over-5', label: 'Score 6 or higher' }, { value: 'pass', label: 'Stage 2 pass' }],
  rs: [{ value: 'all', label: 'Any RS momentum' }, { value: 'over-5', label: 'Above 5' }, { value: 'over-8', label: 'Above 8' }, { value: 'under-5', label: 'Below 5' }],
  rsRank: [{ value: 'all', label: 'Any current RS rank' }, { value: 'over-80', label: 'Above 80' }, { value: 'over-90', label: 'Above 90' }, { value: 'under-20', label: 'Below 20' }],
}

function formatShortDate(value: string | null | undefined) {
  if (!value) return null
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return value
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

function rankTone(rank: number | null | undefined) {
  if (rank == null) return 'rank-missing'
  if (rank >= 70) return 'rank-strong'
  if (rank <= 40) return 'rank-weak'
  return 'rank-mid'
}

function App() {
  const [query, setQuery] = useState('')
  const [marketData, setMarketData] = useState<Awaited<ReturnType<typeof loadMarketData>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [displayLimit, setDisplayLimit] = useState(100)
  const [marketCapFilter, setMarketCapFilter] = useState('All market cap')
  const [sectorFilter, setSectorFilter] = useState('All sector')
  const [segmentFilter, setSegmentFilter] = useState<'all' | 'fno' | 'non-fno'>('all')
  const [segmentMenuAnchor, setSegmentMenuAnchor] = useState<HTMLElement | null>(null)
  const [stockSortKey, setStockSortKey] = useState<StockSortKey>('rsi')
  const [stockSortDirection, setStockSortDirection] = useState<'asc' | 'desc'>('desc')
  const [stockColumnFilters, setStockColumnFilters] = useState<StockColumnFilters>({})
  const [stockFilterMenu, setStockFilterMenu] = useState<{ anchorEl: HTMLElement; key: StockFilterKey } | null>(null)
  const [market, setMarket] = useState<MarketCode>('IN')
  const [period, setPeriod] = useState('D')
  const [selected, setSelected] = useState<string[]>(['EMAs Aligned'])
  const [darvasLookback, setDarvasLookback] = useState<number[]>([1])
  const [darvasLookbackAnchor, setDarvasLookbackAnchor] = useState<HTMLElement | null>(null)
  const [activeTab, setActiveTab] = useState(0)
  const [marketHealth, setMarketHealth] = useState(true)
  const [copied, setCopied] = useState(false)
  const [chartSymbol, setChartSymbol] = useState<string | null>(null)
  const [indexChartTarget, setIndexChartTarget] = useState<{ symbol: string; name: string; chg1d: number | null } | null>(null)
  const tableScrollRef = useRef<HTMLDivElement | null>(null)
  const getRowPrice = (row: ScannerRow) => market === 'US' ? row.currentClose ?? row.exchangeClose : row.exchangeClose ?? row.currentClose
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setMarketData(null)
    setLoadError(null)
    loadMarketData(controller.signal, market)
      .then(data => setMarketData(data))
      .catch(error => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Unable to load market data')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [market])

  const sortedStocks = useMemo(() => [...(marketData?.snapshot.results ?? [])].sort((a, b) => {
    const value = (row: ScannerRow): number | string | null => {
      if (stockSortKey === 'symbol' || stockSortKey === 'sector') return row[stockSortKey]
      if (stockSortKey === 'price') return getRowPrice(row) ?? null
      if (stockSortKey === 'marketCapCr') return market === 'US' ? row.marketCapUsd ?? null : row.marketCapCr
      if (stockSortKey === 'emas') return Number(row.aboveEma10) + Number(row.aboveEma20) + Number(row.aboveEma50) + Number(row.aboveEma200)
      return row[stockSortKey] ?? null
    }
    const left = value(a)
    const right = value(b)
    if (left == null) return right == null ? 0 : 1
    if (right == null) return -1
    const comparison = typeof left === 'string' && typeof right === 'string' ? left.localeCompare(right) : Number(left) - Number(right)
    return comparison * (stockSortDirection === 'asc' ? 1 : -1)
  }), [marketData, market, stockSortKey, stockSortDirection])
  const sectorOptions = useMemo(() => [...new Set(sortedStocks.map(row => row.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [sortedStocks])
  const indexLookup = useMemo(() => new Map((marketData?.indexes ?? []).map(index => [index.symbol, index])), [marketData])
  const darvasPivotHistoryAvailable = useMemo(() => (marketData?.snapshot.results ?? []).some(row => row.dailyPivots != null && row.prevDailyPivots != null && row.r1CrossedAgos != null), [marketData])
  const supportedRecommendations = new Set(['EMAs Aligned', 'EMAs Converge', 'RSI > MA', 'Breakout stocks', 'IPO stocks', 'Segment', 'Veltrix Filter'])
  const visibleRows = useMemo(() => sortedStocks.filter(row => {
    const companyName = marketData?.companyNames[row.symbol] ?? ''
    const searchTerm = query.trim().toLowerCase()
    if (searchTerm) return `${row.symbol} ${companyName} ${row.sector}`.toLowerCase().includes(searchTerm)
    if (marketCapFilter !== 'All market cap' && row.marketCap !== marketCapFilter) return false
    if (sectorFilter !== 'All sector' && row.sector !== sectorFilter) return false
    const price = getRowPrice(row)
    const filter = stockColumnFilters
    const tickerStart = row.symbol[0]?.toUpperCase() ?? ''
    if (filter.ticker === 'a-f' && !/[A-F]/.test(tickerStart)) return false
    if (filter.ticker === 'g-l' && !/[G-L]/.test(tickerStart)) return false
    if (filter.ticker === 'm-r' && !/[M-R]/.test(tickerStart)) return false
    if (filter.ticker === 's-z' && !/[S-Z]/.test(tickerStart)) return false
    if (filter.price === 'under-100' && !(price != null && price < 100)) return false
    if (filter.price === '100-1000' && !(price != null && price >= 100 && price <= 1000)) return false
    if (filter.price === 'over-1000' && !(price != null && price > 1000)) return false
    if (filter.change === 'gainers' && !(row.chg1d != null && row.chg1d > 0)) return false
    if (filter.change === 'losers' && !(row.chg1d != null && row.chg1d < 0)) return false
    if (filter.change === 'up-1' && !(row.chg1d != null && row.chg1d >= 1)) return false
    if (filter.change === 'down-1' && !(row.chg1d != null && row.chg1d <= -1)) return false
    if (filter.rsi === 'over-60' && !(row.rsi != null && row.rsi >= 60)) return false
    if (filter.rsi === 'over-70' && !(row.rsi != null && row.rsi >= 70)) return false
    if (filter.rsi === 'under-40' && !(row.rsi != null && row.rsi <= 40)) return false
    if (filter.rsi === 'under-30' && !(row.rsi != null && row.rsi <= 30)) return false
    if (filter.volume === 'over-1' && !(row.volRatio1d9d != null && row.volRatio1d9d >= 1)) return false
    if (filter.volume === 'over-2' && !(row.volRatio1d9d != null && row.volRatio1d9d >= 2)) return false
    if (filter.volume === 'over-5' && !(row.volRatio1d9d != null && row.volRatio1d9d >= 5)) return false
    if (filter.gap === 'positive' && !(row.gapPct != null && row.gapPct > 0)) return false
    if (filter.gap === 'negative' && !(row.gapPct != null && row.gapPct < 0)) return false
    if (filter.gap === 'large' && !(row.gapPct != null && Math.abs(row.gapPct) >= 2)) return false
    if (filter.high === 'near-2' && !(row.w52HighDist != null && row.w52HighDist >= -2)) return false
    if (filter.high === 'near-5' && !(row.w52HighDist != null && row.w52HighDist >= -5)) return false
    if (filter.high === 'below-10' && !(row.w52HighDist != null && row.w52HighDist <= -10)) return false
    if (filter.emas === 'all-above' && !(row.aboveEma10 && row.aboveEma20 && row.aboveEma50 && row.aboveEma200)) return false
    if (filter.emas === 'above-20' && !row.aboveEma20) return false
    if (filter.emas === 'below-20' && row.aboveEma20) return false
    if (filter.distance === 'above' && !(row.emaDistPct != null && row.emaDistPct > 0)) return false
    if (filter.distance === 'below' && !(row.emaDistPct != null && row.emaDistPct < 0)) return false
    if (filter.distance === 'near' && !(row.emaDistPct != null && Math.abs(row.emaDistPct) <= 2)) return false
    if (filter.cross === 'bull' && row.emaCross !== 'bull') return false
    if (filter.cross === 'bear' && row.emaCross !== 'bear') return false
    if (filter.cross === 'recent' && !(row.emaCrossCandles != null && row.emaCrossCandles <= 5)) return false
    if (filter.cross === 'none' && row.emaCrossCandles != null) return false
    const breakoutGain = row.breakoutGain ?? row.breakoutCandles?.[0]?.gain ?? null
    if (filter.dailyPivot === 'present' && !row.dailyZone) return false
    if (filter.dailyPivot && filter.dailyPivot !== 'all' && filter.dailyPivot !== 'present' && row.dailyZone !== filter.dailyPivot) return false
    if (filter.weeklyPivot === 'present' && !row.weeklyZone) return false
    if (filter.weeklyPivot && filter.weeklyPivot !== 'all' && filter.weeklyPivot !== 'present' && row.weeklyZone !== filter.weeklyPivot) return false
    if (filter.breakout === 'present' && breakoutGain == null) return false
    if (filter.breakout === 'none' && breakoutGain != null) return false
    if (filter.breakout === 'over-5' && !(breakoutGain != null && breakoutGain >= 5)) return false
    if (filter.breakout === 'over-10' && !(breakoutGain != null && breakoutGain >= 10)) return false
    if (filter.stage2 === 'over-0' && !(row.stage2Score != null && row.stage2Score > 0)) return false
    if (filter.stage2 === 'over-5' && !(row.stage2Score != null && row.stage2Score >= 6)) return false
    if (filter.stage2 === 'pass' && row.stage2Pass !== true) return false
    if (filter.rs === 'over-5' && !(row.rsSwing != null && row.rsSwing > 5)) return false
    if (filter.rs === 'over-8' && !(row.rsSwing != null && row.rsSwing > 8)) return false
    if (filter.rs === 'under-5' && !(row.rsSwing != null && row.rsSwing < 5)) return false
    if (filter.rsRank === 'over-80' && !(row.rsRankT0 != null && row.rsRankT0 > 80)) return false
    if (filter.rsRank === 'over-90' && !(row.rsRankT0 != null && row.rsRankT0 > 90)) return false
    if (filter.rsRank === 'under-20' && !(row.rsRankT0 != null && row.rsRankT0 < 20)) return false
    const isSegmentMatch = !!marketData?.segmentSymbols[row.symbol]
    if (segmentFilter === 'fno' && !isSegmentMatch) return false
    if (segmentFilter === 'non-fno' && isSegmentMatch) return false
    return selected.every(filter => {
      if (filter === 'EMAs Aligned') {
        if (row.currentClose == null) return false
        const emaSequence = [row.currentClose, row.ema10, row.ema20, row.ema50, row.ema200].filter((value): value is number => value != null)
        return emaSequence.length >= 3 && emaSequence.every((value, index) => index === 0 || emaSequence[index - 1] > value)
      }
      if (filter === 'EMAs Converge') {
        const emas = [row.ema10, row.ema20, row.ema50, row.ema200].filter((value): value is number => value != null && value > 0)
        const close = row.currentClose ?? row.exchangeClose
        return close != null && emas.length > 1 && emas.every(value => close > value) && (Math.max(...emas) - Math.min(...emas)) / close <= 0.02
      }
      if (filter === 'RSI > MA') return row.rsiAboveMa
      if (filter === 'Breakout stocks') return row.pass
      if (filter === 'IPO stocks') return !!marketData?.ipoSymbols[row.symbol]
      if (filter === 'Veltrix Filter') {
        const close = row.currentClose
        const dailyEmas = [row.ema10, row.ema20, row.ema50, row.ema200].filter((ema): ema is number => ema != null && Number.isFinite(ema))
        if (close == null || dailyEmas.length === 0 || dailyEmas.some(ema => close < ema) || (row.w52HighDist ?? -100) < -20) return false

        // The reference filter also requires a recent R1 cross and a contracting daily pivot range.
        // The public scanner snapshot currently omits those three pivot fields, so use its available
        // EMA and 52-week-high checks until pivot history is supplied by the feed.
        if (!darvasPivotHistoryAvailable) return true
        const currentPivot = row.dailyPivots
        const previousPivot = row.prevDailyPivots
        const crossedR1InLookback = row.r1CrossedAgos?.some(daysAgo => darvasLookback.includes(daysAgo + 1)) ?? false
        if (!currentPivot || !previousPivot || !crossedR1InLookback) return false
        return Math.round((currentPivot.r1 - currentPivot.s1) * 100) < Math.round((previousPivot.r1 - previousPivot.s1) * 100)
      }
      return true
    })
  }), [sortedStocks, marketData, query, marketCapFilter, sectorFilter, segmentFilter, selected, stockColumnFilters, darvasPivotHistoryAvailable, darvasLookback])
  const tableRows = visibleRows.slice(0, displayLimit)
  const chartIndex = chartSymbol ? tableRows.findIndex(row => row.symbol === chartSymbol) : -1
  const chartStock = chartIndex >= 0 ? tableRows[chartIndex] : null
  const breadth = marketData?.breadth[marketData.breadth.length - 1]
  const previousBreadth = marketData && marketData.breadth.length > 1 ? marketData.breadth[marketData.breadth.length - 2] : undefined
  const latestTradingDate = marketData?.tradingDates[marketData.tradingDates.length - 1]
  const displayScanDate = market === 'US' ? latestTradingDate ?? marketData?.snapshot.scanDate : marketData?.snapshot.scanDate
  const indexCards: [string, string][] = market === 'US'
    ? (marketData?.indexes.slice(0, 4).map(index => [index.symbol, index.displayName]) ?? [])
    : [
      ['NIFTY 50', 'Nifty 50'], ['NIFTY 100', 'Nifty LargeCap 100'],
      ['NIFTY MIDCAP 150', 'Nifty MidCap 150'], ['NIFTY SMLCAP 250', 'Nifty SmallCap 250'],
    ]
  const healthCards = breadth ? [
    ['Advance / decline', breadth.all.advDecRatio, 'advDecRatio'],
    ['Above 20 EMA', breadth.all.pctAboveEma20, 'pctAboveEma20'],
    ['Above 200 EMA', breadth.all.pctAboveEma200, 'pctAboveEma200'],
    ['RSI above 60', breadth.all.pctAboveRsi60, 'pctAboveRsi60'],
    ['Above daily pivot', breadth.all.pctAboveDailyPivot, 'pctAboveDailyPivot'],
    ['Near 52-week high', breadth.all.pctNear52wHigh, 'pctNear52wHigh'],
    ['Recent breakout', breadth.all.pctWithBreakout, 'pctWithBreakout'],
  ] as const : []
  const deltaText = (key: string) => {
    const current = breadth?.all[key as keyof typeof breadth.all]
    const previous = previousBreadth?.all[key as keyof typeof previousBreadth.all]
    if (current === undefined || previous === undefined) return '—'
    const delta = current - previous
    return `${delta >= 0 ? '↗' : '↘'} ${Math.abs(delta).toFixed(1)} pts`
  }
  const toggleRecommendation = (label: string) => setSelected(current => current.includes(label) ? current.filter(item => item !== label) : [...current, label])
  const toggleStockSort = (key: StockSortKey) => {
    setDisplayLimit(100)
    if (stockSortKey === key) setStockSortDirection(direction => direction === 'asc' ? 'desc' : 'asc')
    else { setStockSortKey(key); setStockSortDirection(key === 'symbol' || key === 'sector' ? 'asc' : 'desc') }
  }
  const renderStockHeader = (label: string, sortKey: StockSortKey, filterKey?: StockFilterKey, sublabel?: string) => <th key={label}><div className="stock-header-content"><button type="button" className="stock-sort-button" onClick={() => toggleStockSort(sortKey)} aria-label={`Sort by ${label}`}>{stockSortKey === sortKey ? stockSortDirection === 'asc' ? '↑' : '↓' : '↕'} <span>{label}</span></button>{filterKey && <IconButton size="small" className={`column-filter-button ${((filterKey === 'marketCap' && marketCapFilter !== 'All market cap') || (filterKey === 'sector' && sectorFilter !== 'All sector') || (filterKey !== 'marketCap' && filterKey !== 'sector' && !!stockColumnFilters[filterKey] && stockColumnFilters[filterKey] !== 'all')) ? 'is-filtered' : ''}`} aria-label={`Filter ${label}`} onClick={event => setStockFilterMenu({ anchorEl: event.currentTarget, key: filterKey })}><TuneRoundedIcon /></IconButton>}</div>{sublabel && <small>{sublabel}</small>}</th>
  const filterMenuOptions = stockFilterMenu?.key === 'marketCap'
    ? [{ value: 'All market cap', label: 'All market cap' }, ...[...new Set(sortedStocks.map(row => row.marketCap).filter(Boolean))].sort().map(cap => ({ value: cap, label: cap }))]
    : stockFilterMenu?.key === 'sector'
      ? [{ value: 'All sector', label: 'All sectors' }, ...sectorOptions.map(sector => ({ value: sector, label: sector }))]
      : stockFilterMenu?.key === 'dailyPivot'
        ? [{ value: 'all', label: 'Any daily pivot' }, { value: 'present', label: 'Pivot available' }, ...[...new Set(sortedStocks.map(row => row.dailyZone).filter((zone): zone is string => !!zone))].sort().map(zone => ({ value: zone, label: zone }))]
        : stockFilterMenu?.key === 'weeklyPivot'
          ? [{ value: 'all', label: 'Any weekly pivot' }, { value: 'present', label: 'Pivot available' }, ...[...new Set(sortedStocks.map(row => row.weeklyZone).filter((zone): zone is string => !!zone))].sort().map(zone => ({ value: zone, label: zone }))]
      : stockFilterMenu ? stockFilterOptions[stockFilterMenu.key].map(option => ({ ...option, label: market === 'US' ? option.label.replace(/₹/g, '$') : option.label })) : []
  const activeSortLabel = ({ marketCapCr: 'Market cap', symbol: 'Ticker', sector: 'Sector', price: 'Price', chg1d: '1D change', rsi: 'RSI', volRatio1d9d: 'Volume', gapPct: 'Gap', w52HighDist: '52W high', emas: 'EMAs', emaDistPct: '% from 20EMA', emaCrossCandles: 'EMA cross', dailyZone: 'D-Pivot', weeklyZone: 'W-Pivot', breakoutGain: 'BO Candle %', stage2Score: 'Stage 2', rsSwing: 'RS', rsRankT0: 'RS rank T0' } satisfies Record<StockSortKey, string>)[stockSortKey]

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box className="app-shell">
        <Box className="top-rule" />
        <AppBar position="static" elevation={0} color="transparent" className="header">
          <Toolbar className="header-toolbar">
            <Box className="brand"><img className="brand-logo" src={`${import.meta.env.BASE_URL}veltrix-logo.svg`} alt="VELTRIX" /></Box>
            <TextField className="search" size="small" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search symbol, company, or sector (search overrides applied filters)" slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon /></InputAdornment>, endAdornment: <InputAdornment position="end"><kbd>/</kbd></InputAdornment> } }} />
            <Stack direction="row" spacing={0.8} sx={{ alignItems: 'center' }} className="header-actions">
              <ToggleButtonGroup exclusive value={market} onChange={(_, value: MarketCode | null) => {
                if (!value || value === market) return
                setMarket(value)
                setIndexChartTarget(null)
                setMarketCapFilter('All market cap')
                setSectorFilter('All sector')
                setSegmentFilter('all')
                setStockColumnFilters({})
                setDisplayLimit(100)
                setQuery('')
              }} size="small" className="market-toggle"><ToggleButton value="IN">IN</ToggleButton><ToggleButton value="US">US</ToggleButton></ToggleButtonGroup>
              <Tooltip title="Favorites"><IconButton><FavoriteBorderRoundedIcon color="error" /></IconButton></Tooltip><Tooltip title="Messages"><IconButton><ChatBubbleOutlineRoundedIcon /></IconButton></Tooltip><Tooltip title="Help"><IconButton><HelpOutlineRoundedIcon /></IconButton></Tooltip><Tooltip title="Theme"><IconButton><DarkModeOutlinedIcon /></IconButton></Tooltip><Avatar className="profile">S</Avatar>
            </Stack>
          </Toolbar>
        </AppBar>

        <Box component="main" className="dashboard">
          <Paper variant="outlined" className="indices">
            {indexCards.map(([symbol, name]) => {
              const item = indexLookup.get(symbol)
              const indexClose = item?.exchangeClose ?? item?.currentClose
              const indexChange = item?.chg1d
              const changeTone = indexChange == null || indexChange === 0 ? 'neutral' : indexChange > 0 ? 'positive' : 'negative'
              return <Box component="button" type="button" className="index-item" key={symbol} aria-label={`Open ${name} chart`} onClick={() => { setChartSymbol(null); setIndexChartTarget({ symbol, name, chg1d: indexChange ?? null }) }}><Typography>{name}</Typography><strong>{indexClose == null ? '—' : indexClose.toLocaleString(market === 'US' ? 'en-US' : 'en-IN', { maximumFractionDigits: 2 })}</strong><b className={`index-change-${changeTone}`}>{indexChange == null ? '—' : `${indexChange > 0 ? '+' : ''}${indexChange.toFixed(2)}%`}</b></Box>
            })}
          </Paper>
          <Paper variant="outlined" className="health-grid">
            {healthCards.map(([label, value, key]) => {
              const previous = previousBreadth?.all[key]
              const positive = previous === undefined || value >= previous
              return <Box className="health-item" key={label}><Typography>{label}</Typography><Box className="health-value"><strong>{`${value > 0 && key === 'advDecRatio' ? '+' : ''}${value.toFixed(1)}%`}</strong><b className={positive ? 'positive' : 'negative'}>{deltaText(key)}</b></Box></Box>
            })}
          </Paper>

          <Paper variant="outlined" className="control-bar">
            <Tabs value={activeTab} onChange={(_, value) => setActiveTab(value)} className="view-tabs"><Tab icon={<TableChartOutlinedIcon />} iconPosition="start" label="Stocks" /><Tab icon={<ViewListOutlinedIcon />} iconPosition="start" label="Sectors" /></Tabs>
            {activeTab === 0 && <>
            <TextField select size="small" label="MARKET CAP" value={marketCapFilter} onChange={event => { setMarketCapFilter(event.target.value); setDisplayLimit(100) }} className="select-control"><MenuItem value="All market cap">All market cap</MenuItem>{[...new Set(sortedStocks.map(row => row.marketCap).filter(Boolean))].sort().map(cap => <MenuItem key={cap} value={cap}>{cap}</MenuItem>)}</TextField>
            <TextField select size="small" label="SECTOR" value={sectorFilter} onChange={event => { setSectorFilter(event.target.value); setDisplayLimit(100) }} className="select-control sector-select"><MenuItem value="All sector">All sector</MenuItem>{sectorOptions.map(sector => <MenuItem key={sector} value={sector}>{sector}</MenuItem>)}</TextField>
            <ToggleButtonGroup exclusive size="small" value={period} onChange={(_, value) => value && setPeriod(value)} className="period-toggle"><ToggleButton value="D">D</ToggleButton><ToggleButton value="W">W</ToggleButton></ToggleButtonGroup>
            <Button variant="outlined" startIcon={<VisibilityOutlinedIcon />}>Mantis Eye</Button><Button variant="outlined" startIcon={<GridViewRoundedIcon />}>Charts</Button>
            <Button variant={marketHealth ? 'contained' : 'outlined'} className="health-button" onClick={() => setMarketHealth(!marketHealth)} startIcon={marketHealth ? <KeyboardArrowUpRoundedIcon /> : <KeyboardArrowDownRoundedIcon />}>Market Health</Button>
            <Button variant="outlined" startIcon={<BookmarkBorderRoundedIcon />} endIcon={<KeyboardArrowDownRoundedIcon />}>My Setups</Button><Button variant="outlined" startIcon={<StarBorderRoundedIcon />} endIcon={<KeyboardArrowDownRoundedIcon />}>Watchlists</Button>
            <Button variant="outlined" startIcon={<TuneRoundedIcon />}>Filters</Button><Button variant="outlined" startIcon={<ViewColumnOutlinedIcon />}>Columns</Button>
            </>}
          </Paper>

          {activeTab === 1 ? <SectorsDashboard scannerRows={marketData?.snapshot.results ?? []} scannerLoading={loading} market={market} /> : <>
          <Paper variant="outlined" className="results-card">
            <Box className="recommend-bar"><Typography className="recommend-label">RECOMMENDED FILTERS:</Typography><Stack direction="row" className="recommend-list">{recommendations.map((label) => {
              const isSegment = label === 'Segment'
              const isChosen = isSegment ? segmentFilter !== 'all' : selected.includes(label)
              const tooltip = label === 'Veltrix Filter'
                ? darvasPivotHistoryAvailable
                  ? 'Above available daily EMAs, within 20% of the 52-week high, with a recent R1 cross and a contracting daily pivot range.'
                  : 'Above available daily EMAs and within 20% of the 52-week high. The public feed does not include daily pivot-cross history, so the R1 contraction check is unavailable.'
                : supportedRecommendations.has(label) ? '' : 'This filter needs fields that are not included in the public market snapshot'
              const segmentLabel = segmentFilter === 'all' ? label : segmentFilter === 'fno' ? market === 'US' ? 'ETF stocks' : 'F&O stocks' : market === 'US' ? 'Non-ETF' : 'Non F&O'
              const chip = <Chip label={isSegment ? <span className="segment-chip-label">{segmentLabel}<KeyboardArrowDownRoundedIcon /></span> : label} disabled={!supportedRecommendations.has(label)} onClick={event => { if (isSegment) setSegmentMenuAnchor(event.currentTarget); else { setDisplayLimit(100); if (label === 'Veltrix Filter') setSelected(current => current.includes(label) ? current.filter(item => item !== label) : [label]); else toggleRecommendation(label) } }} variant={isChosen ? 'filled' : 'outlined'} className={`recommend-chip ${isChosen ? 'chosen' : ''}`} />
              return <Tooltip key={label} title={tooltip}><span className="recommend-chip-wrap">{chip}{label === 'Veltrix Filter' && <IconButton size="small" className={`darvas-chip-settings ${isChosen ? 'chosen' : ''}`} aria-label="Configure Veltrix Filter lookback" onClick={event => setDarvasLookbackAnchor(event.currentTarget)}><TuneRoundedIcon /></IconButton>}</span></Tooltip>
            })}</Stack><Menu anchorEl={segmentMenuAnchor} open={Boolean(segmentMenuAnchor)} onClose={() => setSegmentMenuAnchor(null)}><MenuItem selected={segmentFilter === 'all'} onClick={() => { setSegmentFilter('all'); setSegmentMenuAnchor(null); setDisplayLimit(100) }}>All stocks</MenuItem><MenuItem selected={segmentFilter === 'fno'} onClick={() => { setSegmentFilter('fno'); setSegmentMenuAnchor(null); setDisplayLimit(100) }}>{market === 'US' ? 'ETF stocks' : 'F&O stocks'}</MenuItem><MenuItem selected={segmentFilter === 'non-fno'} onClick={() => { setSegmentFilter('non-fno'); setSegmentMenuAnchor(null); setDisplayLimit(100) }}>{market === 'US' ? 'Exclude ETFs' : 'Exclude F&O stocks'}</MenuItem></Menu><Menu anchorEl={darvasLookbackAnchor} open={Boolean(darvasLookbackAnchor)} onClose={() => setDarvasLookbackAnchor(null)}><MenuItem disabled>R1 cross lookback</MenuItem>{[1, 2, 3, 4, 5].map(session => <MenuItem key={session} selected={darvasLookback.includes(session)} onClick={() => { setDarvasLookback(current => current.includes(session) ? current.length > 1 ? current.filter(value => value !== session) : current : [...current, session].sort((a, b) => a - b)); setDisplayLimit(100) }}>{session === 1 ? 'Today' : `${session - 1} sessions ago`}</MenuItem>)}</Menu><Button className="clear-button" onClick={() => { setSelected([]); setMarketCapFilter('All market cap'); setSectorFilter('All sector'); setSegmentFilter('all'); setStockColumnFilters({}); setQuery(''); setDisplayLimit(100) }}>Clear all</Button><IconButton className="share-button"><ShareOutlinedIcon /></IconButton></Box>
            <Box className="result-meta"><Typography>{displayScanDate?.split('-').reverse().join('-') ?? 'Loading market scan'} · <strong>{loading ? 'Loading stocks…' : `${visibleRows.length.toLocaleString('en-IN')} stocks`}</strong></Typography><Typography>{loadError ? <span className="api-error">Market data unavailable: {loadError}</span> : market === 'US' && marketData?.availability?.enabled === false ? <span className="api-error">US market data is currently unavailable</span> : <>Active sort: <strong>{activeSortLabel} {stockSortDirection}</strong></>}</Typography></Box>
            <Box className="table-scroll" ref={tableScrollRef}>
              <table className="stock-table">
                <colgroup>
                  <col className="stock-col stock-col-number" /><col className="stock-col stock-col-cap" /><col className="stock-col stock-col-ticker" /><col className="stock-col stock-col-sector" />
                  <col className="stock-col stock-col-price" /><col className="stock-col stock-col-change" /><col className="stock-col stock-col-rsi" /><col className="stock-col stock-col-volume" /><col className="stock-col stock-col-gap" /><col className="stock-col stock-col-high" />
                  <col className="stock-col stock-col-emas" /><col className="stock-col stock-col-ema-distance" /><col className="stock-col stock-col-ema-cross" />
                  <col className="stock-col stock-col-daily-pivot" /><col className="stock-col stock-col-weekly-pivot" /><col className="stock-col stock-col-breakout" /><col className="stock-col stock-col-stage2" /><col className="stock-col stock-col-rs" /><col className="stock-col stock-col-rs-history" />
                </colgroup>
                <thead>
                  <tr className="group-head">
                    <th><Tooltip title="Full screen"><IconButton size="small" aria-label="Toggle full screen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void tableScrollRef.current?.requestFullscreen() }}><FullscreenRoundedIcon /></IconButton></Tooltip></th><th></th>
                    <th><Button size="small" variant="outlined" startIcon={<ContentCopyRoundedIcon />} onClick={() => { void navigator.clipboard?.writeText(visibleRows.map(row => row.symbol).join(', ')); setCopied(true); window.setTimeout(() => setCopied(false), 1600) }}>{copied ? 'Copied!' : 'Copy Tickers'}</Button></th><th></th>
                    <th colSpan={6}>PRICE &amp; VOLUME</th><th colSpan={3}>EMAS</th><th colSpan={2}>PIVOTS</th><th>BREAKOUT STOCKS</th><th></th><th colSpan={2}>RELATIVE STRENGTH</th>
                  </tr>
                  <tr className="column-head">
                    <th>#</th>
                    {renderStockHeader(market === 'US' ? 'M.CAP $B' : 'M.CAP CR.', 'marketCapCr', 'marketCap')}{renderStockHeader('TICKER', 'symbol', 'ticker')}{renderStockHeader('SECTOR', 'sector', 'sector')}
                    {renderStockHeader(market === 'US' ? 'PRICE ($)' : 'PRICE (₹)', 'price', 'price', 'Latest close')}{renderStockHeader('1D%', 'chg1d', 'change')}{renderStockHeader('RSI', 'rsi', 'rsi')}{renderStockHeader('VOLUME', 'volRatio1d9d', 'volume', '1D / 9D')}{renderStockHeader('GAP', 'gapPct', 'gap', 'Opening')}{renderStockHeader('52W HIGH', 'w52HighDist', 'high')}
                    {renderStockHeader('EMAS', 'emas', 'emas')}{renderStockHeader('% FROM 20EMA', 'emaDistPct', 'distance')}{renderStockHeader('EMA CROSS', 'emaCrossCandles', 'cross', '10 × 20')}
                    {renderStockHeader('D-PIVOT', 'dailyZone', 'dailyPivot')}{renderStockHeader('W-PIVOT', 'weeklyZone', 'weeklyPivot')}{renderStockHeader('BO CANDLE %', 'breakoutGain', 'breakout')}{renderStockHeader('STAGE 2', 'stage2Score', 'stage2')}{renderStockHeader('RS', 'rsSwing', 'rs', 'momentum')}{renderStockHeader('RS RANK HISTORY', 'rsRankT0', 'rsRank', 'T-30 · T-15 · T-5 · T0')}
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row: ScannerRow, i: number) => {
                    const breakoutGain = row.breakoutGain ?? row.breakoutCandles?.[0]?.gain ?? null
                    const breakoutDate = formatShortDate(row.breakoutDate ?? row.breakoutCandles?.[0]?.date)
                    const rankHistory = [row.rsRankT30, row.rsRankT15, row.rsRankT5, row.rsRankT0]
                    return <tr key={row.symbol}>
                      <td className="muted-cell">{i + 1}</td><td className="right">{market === 'US' ? row.marketCapUsd == null ? '—' : (row.marketCapUsd / 1_000_000_000).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : row.marketCapCr == null ? '—' : Math.round(row.marketCapCr).toLocaleString('en-IN')}</td>
                      <td className="ticker"><Tooltip title={`${marketData?.companyNames[row.symbol] || row.symbol} - ${row.sector}`} placement="top" arrow><button type="button" className="ticker-label ticker-chart-trigger" onClick={() => setChartSymbol(row.symbol)} aria-label={`Open ${row.symbol} chart`}><BarChartRoundedIcon /><span className="ticker-copy"><strong>{row.symbol}</strong><small>{marketData?.companyNames[row.symbol] || row.symbol}</small></span></button></Tooltip><VisibilityOutlinedIcon className="row-eye" /></td><td className="sector-cell">{row.sector}</td>
                      <td className="right">{getRowPrice(row) == null ? '—' : getRowPrice(row)!.toLocaleString(market === 'US' ? 'en-US' : 'en-IN', { minimumFractionDigits: market === 'US' ? 2 : 1, maximumFractionDigits: market === 'US' ? 2 : 1 })}</td><td><span className={`metric-pill ${(row.chg1d ?? 0) <= 2 ? 'outlined' : ''}`}>{row.chg1d == null ? '—' : `${row.chg1d > 0 ? '+' : ''}${row.chg1d.toFixed(1)}%`}</span></td>
                      <td>{row.rsi == null ? '—' : row.rsi.toFixed(0)} <i className={row.rsi != null && row.rsi < 50 ? 'dot red' : 'dot'} /></td><td>{row.volRatio1d9d == null ? '—' : `${row.volRatio1d9d.toFixed(1)}x`}</td><td><span className="metric-pill outlined">{row.gapPct == null ? '—' : `${row.gapPct > 0 ? '+' : ''}${row.gapPct.toFixed(1)}%`}</span></td><td>{row.w52HighDist == null ? '—' : `${row.w52HighDist.toFixed(1)}%`}</td>
                      <td><Stack direction="row" spacing={0.5}>{([[10, row.aboveEma10], [20, row.aboveEma20], [50, row.aboveEma50], [200, row.aboveEma200]] as const).map(([period, above]) => <span key={period} className={`ema-tag ${above ? '' : 'ema-tag--off'}`}>{period}</span>)}</Stack></td><td>{row.emaDistPct == null ? '—' : `${row.emaDistPct.toFixed(1)}%`}</td><td><span className={`ema-cross ${row.emaCross === 'bull' ? 'ema-cross--bull' : ''}`}>{row.emaCrossCandles == null ? '—' : `${row.emaCrossCandles} days`}</span></td>
                      <td>{row.dailyZone ?? '—'}</td><td>{row.weeklyZone ?? '—'}</td>
                      <td><span className={`metric-pill breakout-pill ${breakoutGain == null ? 'outlined' : ''}`}>{breakoutGain == null ? '—' : `${breakoutGain.toFixed(1)}%`}</span>{breakoutDate && <small className="breakout-date">{breakoutDate}</small>}</td>
                      <td><span className={`stage2-score ${row.stage2Score == null ? 'missing' : row.stage2Score >= 6 ? 'passing' : ''}`}>{row.stage2Score == null ? '—' : `${row.stage2Score}/7`}</span></td><td>{row.rsSwing == null ? '—' : row.rsSwing.toFixed(1)}</td>
                      <td><span className="rs-rank-history">{rankHistory.map((rank, rankIndex) => <span className="rs-rank-item" key={rankIndex}>{rankIndex > 0 && <i className="rank-arrow">→</i>}<b className={`rs-rank ${rankTone(rank)}`}>{rank ?? '—'}</b></span>)}</span></td>
                    </tr>
                  })}
                  {!loading && !loadError && tableRows.length === 0 && <tr><td colSpan={19} className="empty-row">No stocks match your search.</td></tr>}
                  {loading && Array.from({ length: 8 }, (_, rowIndex) => <tr key={`loading-row-${rowIndex}`} className="loading-stock-row">
                    <td className="muted-cell">{rowIndex + 1}</td>
                    <td className="right"><Skeleton variant="rounded" width={54} height={12} /></td>
                    <td className="ticker"><span className="loading-row-ticker"><CircularProgress size={16} thickness={5} aria-label={`Loading stock row ${rowIndex + 1}`} /><span className="ticker-copy"><Skeleton width={92} height={15} /><Skeleton width={145} height={13} /></span></span></td>
                    <td><Skeleton width="70%" height={14} /></td>
                    {[44, 39, 28, 34, 42, 38, 74, 44, 58, 38, 38, 55, 38, 30, 84].map((width, cellIndex) => <td key={`loading-cell-${cellIndex}`}><Skeleton variant="rounded" width={width} height={12} /></td>)}
                  </tr>)}
                  {loadError && <tr><td colSpan={19} className="empty-row">Could not load market data. {import.meta.env.PROD ? 'This static deployment needs a server-side API proxy.' : 'Start the Vite dev server to use the configured API proxy.'}</td></tr>}
                </tbody>
              </table>
              <Menu anchorEl={stockFilterMenu?.anchorEl ?? null} open={Boolean(stockFilterMenu)} onClose={() => setStockFilterMenu(null)}>{filterMenuOptions.map(option => {
                const key = stockFilterMenu?.key
                const selectedValue = key === 'marketCap' ? marketCapFilter : key === 'sector' ? sectorFilter : key ? (stockColumnFilters[key as keyof StockColumnFilters] ?? 'all') : 'all'
                return <MenuItem key={option.value} selected={selectedValue === option.value} onClick={() => {
                  if (key === 'marketCap') setMarketCapFilter(option.value)
                  else if (key === 'sector') setSectorFilter(option.value)
                  else if (key) setStockColumnFilters(current => ({ ...current, [key]: option.value }))
                  setDisplayLimit(100)
                  setStockFilterMenu(null)
                }}>{option.label}</MenuItem>
              })}</Menu>
            </Box>
            <Box className="table-footer"><Typography>Showing {Math.min(displayLimit, visibleRows.length).toLocaleString('en-IN')} of {(marketData?.snapshot.total ?? 0).toLocaleString('en-IN')}</Typography><Box className="table-pagination-actions">{displayLimit < visibleRows.length && <Button size="small" onClick={() => setDisplayLimit(limit => Math.min(limit + 100, visibleRows.length))}>Show more stocks</Button>}{displayLimit > 100 && <Button size="small" onClick={() => setDisplayLimit(100)}>Show less</Button>}</Box><Typography>Data is for informational purposes only, not investment advice.</Typography></Box>
          </Paper>
          </>}
          {chartStock && <StockChartModal stock={chartStock} companyName={marketData?.companyNames[chartStock.symbol] || chartStock.symbol} market={market} previousSymbol={chartIndex > 0 ? tableRows[chartIndex - 1]?.symbol : undefined} nextSymbol={chartIndex < tableRows.length - 1 ? tableRows[chartIndex + 1]?.symbol : undefined} onNavigate={setChartSymbol} onClose={() => setChartSymbol(null)} />}
          {indexChartTarget && <StockChartModal stock={{ symbol: indexChartTarget.symbol, chg1d: indexChartTarget.chg1d }} companyName={indexChartTarget.name} market={market} kind="index" onNavigate={() => undefined} onClose={() => setIndexChartTarget(null)} />}
        </Box>
      </Box>
    </ThemeProvider>
  )
}

export default App
