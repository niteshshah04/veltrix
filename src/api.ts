export type ScannerRow = {
  symbol: string
  sector: string
  marketCap: string
  marketCapCr: number | null
  marketCapUsd?: number | null
  currentClose: number | null
  exchangeClose: number | null
  candleDate: string
  chg1d: number | null
  rsi: number | null
  volRatio1d9d: number | null
  gapPct: number | null
  w52HighDist: number | null
  aboveEma10: boolean
  aboveEma20: boolean
  aboveEma50: boolean
  aboveEma200: boolean
  ema10: number | null
  ema20: number | null
  ema50: number | null
  ema200: number | null
  rsiAboveMa: boolean
  chg1w: number | null
  chg1m: number | null
  emaDistPct: number | null
  emaCross: string | null
  emaCrossCandles: number | null
  pass: boolean
  dailyZone?: string | null
  weeklyZone?: string | null
  breakoutGain?: number | null
  breakoutDate?: string | null
  breakoutCandles?: { gain: number; daysAgo: number; date?: string }[]
  stage2Score?: number | null
  stage2Pass?: boolean | null
  rsSwing?: number | null
  rsRankT30?: number | null
  rsRankT15?: number | null
  rsRankT5?: number | null
  rsRankT0?: number | null
  dailyPivots?: { r1: number; s1: number } | null
  prevDailyPivots?: { r1: number; s1: number } | null
  r1CrossedAgos?: number[] | null
}

export type ScannerSnapshot = {
  id: string
  scanTime: string
  scanDate: string
  total: number
  results: ScannerRow[]
}

export type MarketUniverse = {
  companyNames: Record<string, string>
  ipoSymbols: Record<string, boolean>
  fnoSymbols?: Record<string, boolean>
  etfSymbols?: Record<string, boolean>
}

export type MarketCode = 'IN' | 'US'
export type MarketAvailability = { enabled: boolean; admin: boolean }

export type StockChartCandle = {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export type StockChartSeries = {
  candles: StockChartCandle[]
  ema10?: (number | null)[]
  ema20?: (number | null)[]
  ema50?: (number | null)[]
  ema200?: (number | null)[]
  rsi?: (number | null)[]
  rsiAverage?: (number | null)[]
  volumeAverage?: (number | null)[]
}

export type StockChartResponse = StockChartSeries & {
  symbol: string
  weekly: StockChartSeries
}

export type ChartPivotStep = {
  pp?: number | null
  r1?: number | null
  r2?: number | null
  r3?: number | null
  s1?: number | null
  s2?: number | null
  s3?: number | null
  [key: string]: number | null | undefined
}

export type StockChartAccess = {
  dailyPivotSteps?: (ChartPivotStep | null)[]
  weeklyPivotSteps?: (ChartPivotStep | null)[]
  darvasBoxTop?: (number | null)[]
  darvasBoxBottom?: (number | null)[]
  weeklyDarvasBoxTop?: (number | null)[]
  weeklyDarvasBoxBottom?: (number | null)[]
  fractalHighLevel?: (number | null)[]
  fractalLowLevel?: (number | null)[]
  fractalBreakoutDirection?: (('up' | 'down' | null) | null)[]
  weeklyFractalHighLevel?: (number | null)[]
  weeklyFractalLowLevel?: (number | null)[]
  weeklyFractalBreakoutDirection?: (('up' | 'down' | null) | null)[]
}

export type MarketIndex = {
  symbol: string
  displayName: string
  exchangeClose?: number | null
  currentClose?: number | null
  chg1d: number | null
  chg1w: number | null
  chg1m: number | null
}

export type BreadthSnapshot = {
  date: string
  all: {
    pctAboveEma20: number
    pctAboveEma200: number
    pctAboveRsi60: number
    pctAboveDailyPivot: number
    pctNear52wHigh: number
    advDecRatio: number
    pctWithBreakout: number
  }
}

export type SectorIndexRow = {
  symbol: string
  displayName: string
  currentClose: number | null
  exchangeClose?: number | null
  chg1d: number | null
  chg1w: number | null
  w52HighDist: number | null
  rsi: number | null
  wRsi: number | null
  ema10: number | null
  ema20: number | null
  ema50: number | null
  ema200: number | null
  aboveEma10: boolean
  aboveEma20: boolean
  aboveEma50: boolean
  aboveEma200: boolean
  wEma10?: number | null
  wEma20?: number | null
  wEma50?: number | null
  wEma200?: number | null
  wAboveEma10?: boolean
  wAboveEma20?: boolean
  wAboveEma50?: boolean
  wAboveEma200?: boolean
  emaDistPct: number | null
  emaCross: string | null
  emaCrossCandles: number | null
  wEmaCross?: string | null
  wEmaCrossCandles?: number | null
  dailyZone: string | null
  weeklyZone: string | null
  rsRankT30: number | null
  rsRankT15: number | null
  rsRankT5: number | null
  rsRankT0: number | null
  [key: string]: unknown
}

export type SectorCmfSnapshot = {
  date: string
  bucketDates: { today: string; week1: string; week2: string; month1: string }
  sectors: Record<string, { today: number; week1: number; week2: number; month1: number; trend: string }>
}

export type SectorShareDay = {
  date: string
  sectors: Record<string, { shareTodayPct: number; shareChangePts1d: number }>
}

type ApiResult<T> = { data: T | null; error: string | null }
export type SectorData = {
  indices: ApiResult<SectorIndexRow[]>
  constituents: ApiResult<Record<string, string[]>>
  cmf: ApiResult<SectorCmfSnapshot>
  shareHistory: ApiResult<SectorShareDay[]>
  watchlist: ApiResult<unknown>
}

type SnapshotResponse = { snapshot: ScannerSnapshot }
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const staticApiFiles: Record<string, string> = {
  '/api/scanner/snapshot': 'scanner-snapshot.json',
  '/api/sector-indices': 'sector-indices.json',
  '/api/breadth/history?limit=365': 'breadth-history.json',
  '/api/universe': 'universe.json',
  '/api/sector-indices/constituents': 'sector-constituents.json',
  '/api/sector-cmf': 'sector-cmf.json',
  '/api/sector-share/history?limit=15': 'sector-share-history.json',
  '/api/user/index-watchlist': 'index-watchlist.json',
  '/api/us/scanner/snapshot': 'us-scanner-snapshot.json',
  '/api/us/sector-indices': 'us-sector-indices.json',
  '/api/us/breadth/history?limit=365': 'us-breadth-history.json',
  '/api/us/universe': 'us-universe.json',
  '/api/us/market/trading-dates': 'us-trading-dates.json',
  '/api/us/availability': 'us-availability.json',
  '/api/us/sector-cmf': 'us-sector-cmf.json',
  '/api/us/sector-share/history?limit=15': 'us-sector-share-history.json',
}

function withApiBase(path: string) {
  // Public lookup files live beside the app, not under /api or /data.
  if (!path.startsWith('/api/')) return path
  if (apiBaseUrl) return `${apiBaseUrl}${path}`
  if (import.meta.env.PROD) {
    const chartMatch = /^\/api\/(us\/)?(stocks|indices)\/([^/]+)\/chart$/.exec(path)
    if (chartMatch) {
      const isUs = Boolean(chartMatch[1])
      const entity = chartMatch[2]
      const symbol = decodeURIComponent(chartMatch[3])
      const fileKey = encodeURIComponent(symbol).replace(/%/g, '_')
      const dataPath = entity === 'indices'
        ? isUs ? `us-index-charts/${fileKey}.json` : `index-charts/${fileKey}.json`
        : isUs ? `us-charts/${fileKey}.json` : `charts/${fileKey}.json`
      return `${import.meta.env.BASE_URL}data/${dataPath}?refresh=${Date.now()}`
    }
    const chartAccessMatch = /^\/api\/(us\/)?(stocks|indices)\/([^/]+)\/chart-access$/.exec(path)
    if (chartAccessMatch) {
      const isUs = Boolean(chartAccessMatch[1])
      const entity = chartAccessMatch[2]
      const symbol = decodeURIComponent(chartAccessMatch[3])
      const fileKey = encodeURIComponent(symbol).replace(/%/g, '_')
      const dataPath = entity === 'indices'
        ? isUs ? `us-index-chart-access/${fileKey}.json` : `index-chart-access/${fileKey}.json`
        : isUs ? `us-chart-access/${fileKey}.json` : null
      if (dataPath) return `${import.meta.env.BASE_URL}data/${dataPath}?refresh=${Date.now()}`
    }
    const file = staticApiFiles[path]
    if (!file) throw new Error(`No static market-data file is configured for ${path}`)
    return `${import.meta.env.BASE_URL}data/${file}?refresh=${Date.now()}`
  }
  return path
}

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(withApiBase(path), { signal, cache: 'no-store', headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Request for ${path} failed (${response.status})`)
  return response.json() as Promise<T>
}

export async function loadMarketData(signal: AbortSignal, market: MarketCode = 'IN') {
  const marketApiPrefix = market === 'US' ? '/api/us' : '/api'
  const [scanner, indexes, breadth, universe, nseCompanyNames, tradingDates, availability] = await Promise.all([
    getJson<SnapshotResponse>(`${marketApiPrefix}/scanner/snapshot`, signal),
    getJson<MarketIndex[]>(`${marketApiPrefix}/sector-indices`, signal),
    getJson<BreadthSnapshot[]>(`${marketApiPrefix}/breadth/history?limit=365`, signal),
    getJson<MarketUniverse>(`${marketApiPrefix}/universe`, signal),
    market === 'IN'
      ? getJson<Record<string, string>>(`${import.meta.env.BASE_URL}nseCompanyNames.json`, signal)
      : Promise.resolve({} as Record<string, string>),
    market === 'US' ? getJson<string[]>('/api/us/market/trading-dates', signal) : Promise.resolve([] as string[]),
    market === 'US' ? getJson<MarketAvailability>('/api/us/availability', signal) : Promise.resolve(null),
  ])

  const segmentSymbols: Record<string, boolean> = market === 'US' ? universe.etfSymbols ?? {} : universe.fnoSymbols ?? {}
  return {
    snapshot: scanner.snapshot,
    indexes,
    breadth,
    companyNames: { ...universe.companyNames, ...nseCompanyNames },
    ipoSymbols: universe.ipoSymbols,
    segmentSymbols,
    tradingDates,
    availability,
  }
}

export function loadStockChart(symbol: string, signal: AbortSignal, market: MarketCode = 'IN') {
  const marketPrefix = market === 'US' ? '/api/us' : '/api'
  return getJson<StockChartResponse>(`${marketPrefix}/stocks/${encodeURIComponent(symbol)}/chart`, signal)
}

export function loadStockChartAccess(symbol: string, signal: AbortSignal, market: MarketCode = 'IN') {
  const marketPrefix = market === 'US' ? '/api/us' : '/api'
  return getJson<StockChartAccess>(`${marketPrefix}/stocks/${encodeURIComponent(symbol)}/chart-access`, signal)
}

export function loadIndexChart(symbol: string, signal: AbortSignal, market: MarketCode = 'IN') {
  const marketPrefix = market === 'US' ? '/api/us' : '/api'
  return getJson<StockChartResponse>(`${marketPrefix}/indices/${encodeURIComponent(symbol)}/chart`, signal)
}

export function loadIndexChartAccess(symbol: string, signal: AbortSignal, market: MarketCode = 'IN') {
  const marketPrefix = market === 'US' ? '/api/us' : '/api'
  return getJson<StockChartAccess>(`${marketPrefix}/indices/${encodeURIComponent(symbol)}/chart-access`, signal)
}

async function getApiResult<T>(path: string, signal: AbortSignal): Promise<ApiResult<T>> {
  try {
    return { data: await getJson<T>(path, signal), error: null }
  } catch (error) {
    if (signal.aborted) throw error
    return { data: null, error: error instanceof Error ? error.message : `Request for ${path} failed` }
  }
}

async function getWatchlistResult(signal: AbortSignal): Promise<ApiResult<unknown>> {
  try {
    const response = await fetch(withApiBase('/api/user/index-watchlist'), { signal, cache: 'no-store', headers: { Accept: 'application/json' } })
    const body: unknown = await response.json()
    if (!response.ok) {
      const message = body && typeof body === 'object' && 'error' in body ? String(body.error) : `Request failed (${response.status})`
      return { data: null, error: message }
    }
    return { data: body, error: null }
  } catch (error) {
    if (signal.aborted) throw error
    return { data: null, error: error instanceof Error ? error.message : 'Index watchlist unavailable' }
  }
}

export async function loadSectorData(signal: AbortSignal, market: MarketCode = 'IN'): Promise<SectorData> {
  const apiPrefix = market === 'US' ? '/api/us' : '/api'
  const [indices, constituents, cmf, shareHistory, watchlist] = await Promise.all([
    getApiResult<SectorIndexRow[]>(`${apiPrefix}/sector-indices`, signal),
    market === 'US'
      ? Promise.resolve<ApiResult<Record<string, string[]>>>({ data: {}, error: null })
      : getApiResult<Record<string, string[]>>('/api/sector-indices/constituents', signal),
    getApiResult<SectorCmfSnapshot>(`${apiPrefix}/sector-cmf`, signal),
    getApiResult<SectorShareDay[]>(`${apiPrefix}/sector-share/history?limit=15`, signal),
    getWatchlistResult(signal),
  ])
  return { indices, constituents, cmf, shareHistory, watchlist }
}
