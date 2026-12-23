import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  loadIndexChart,
  loadIndexChartAccess,
  loadStockChart,
  loadStockChartAccess,
  type ChartPivotStep,
  type StockChartCandle,
  type StockChartResponse,
  type StockChartSeries,
} from './api'

type Timeframe = 'daily' | 'weekly'
type ChartRange = '3M' | '6M' | '12M'
type PivotLevel = 'r1' | 'pp' | 's1'
type ChartPrefs = { timeframe: Timeframe; range: ChartRange; emas: number[]; pivots: boolean; darvas: boolean; fractal: boolean }

type ChartModalProps = {
  stock: {
    symbol: string
    sector?: string | null
    marketCapCr?: number | null
    marketCapUsd?: number | null
    candleDate?: string
    chg1d?: number | null
    w52HighDist?: number | null
  }
  companyName: string
  market: 'IN' | 'US'
  kind?: 'stock' | 'index'
  previousSymbol?: string
  nextSymbol?: string
  onNavigate: (symbol: string) => void
  onClose: () => void
}

type ChartPoint = {
  candle: StockChartCandle
  ema10: number | null
  ema20: number | null
  ema50: number | null
  ema200: number | null
  rsi: number | null
  rsiAverage: number | null
  volumeAverage: number | null
  pivot: ChartPivotStep | null
  darvasTop: number | null
  darvasBottom: number | null
  fractalHigh: number | null
  fractalLow: number | null
  fractalDirection: 'up' | 'down' | null
}

const defaultPrefs: ChartPrefs = { timeframe: 'daily', range: '6M', emas: [10, 20, 50, 200], pivots: false, darvas: false, fractal: false }
const prefsKey = 'veltrix-stock-chart-prefs-v1'
const emaColors: Record<number, string> = { 10: '#19ad84', 20: '#f0a12e', 50: '#4c83df', 200: '#a46bd5' }

function readPrefs(): ChartPrefs {
  try {
    const parsed = JSON.parse(localStorage.getItem(prefsKey) ?? 'null') as Partial<ChartPrefs> | null
    if (!parsed) return defaultPrefs
    return {
      timeframe: parsed.timeframe === 'weekly' ? 'weekly' : 'daily',
      range: parsed.range === '3M' || parsed.range === '12M' ? parsed.range : '6M',
      emas: Array.isArray(parsed.emas) ? parsed.emas.filter(value => [10, 20, 50, 200].includes(value)) : defaultPrefs.emas,
      pivots: parsed.pivots === true,
      darvas: parsed.darvas === true,
      fractal: parsed.fractal === true,
    }
  } catch {
    return defaultPrefs
  }
}

function emaValues(candles: StockChartCandle[], period: number) {
  const factor = 2 / (period + 1)
  let average: number | null = null
  return candles.map(candle => {
    average = average == null ? candle.close : candle.close * factor + average * (1 - factor)
    return average
  })
}

function rsiValues(candles: StockChartCandle[], period = 14) {
  return candles.map((_, index) => {
    if (index < period) return null
    let gains = 0
    let losses = 0
    for (let candleIndex = index - period + 1; candleIndex <= index; candleIndex += 1) {
      const change = candles[candleIndex].close - candles[candleIndex - 1].close
      if (change > 0) gains += change
      else losses -= change
    }
    if (losses === 0) return 100
    const relativeStrength = gains / losses
    return 100 - 100 / (1 + relativeStrength)
  })
}

function rollingAverage(values: (number | null)[], period: number) {
  return values.map((value, index) => {
    if (value == null || index < period - 1) return null
    const recent = values.slice(index - period + 1, index + 1)
    if (recent.some(item => item == null)) return null
    return recent.reduce<number>((sum, item) => sum + (item ?? 0), 0) / period
  })
}

function pivotSteps(candles: StockChartCandle[]): (ChartPivotStep | null)[] {
  return candles.map((_, index) => {
    if (index === 0) return null
    const prior = candles[index - 1]
    const pp = (prior.high + prior.low + prior.close) / 3
    const span = prior.high - prior.low
    return { pp, r1: 2 * pp - prior.low, r2: pp + span, r3: prior.high + 2 * (pp - prior.low), s1: 2 * pp - prior.high, s2: pp - span, s3: prior.low - 2 * (prior.high - pp) }
  })
}

function darvasLevels(candles: StockChartCandle[], lookback = 20) {
  const top: (number | null)[] = []
  const bottom: (number | null)[] = []
  candles.forEach((_, index) => {
    const window = candles.slice(Math.max(0, index - lookback + 1), index + 1)
    top.push(Math.max(...window.map(candle => candle.high)))
    bottom.push(Math.min(...window.map(candle => candle.low)))
  })
  return { top, bottom }
}

function fractalLevels(candles: StockChartCandle[]) {
  let high: number | null = null
  let low: number | null = null
  let previousClose: number | null = null
  const highs: (number | null)[] = []
  const lows: (number | null)[] = []
  const directions: ('up' | 'down' | null)[] = []
  candles.forEach((candle, index) => {
    if (index >= 4) {
      const pivotIndex = index - 2
      const neighbors = candles.slice(pivotIndex - 2, pivotIndex + 3)
      const pivot = candles[pivotIndex]
      if (neighbors.every(item => pivot.high >= item.high)) high = pivot.high
      if (neighbors.every(item => pivot.low <= item.low)) low = pivot.low
    }
    const direction = previousClose != null && high != null && candle.close > high && previousClose <= high
      ? 'up'
      : previousClose != null && low != null && candle.close < low && previousClose >= low ? 'down' : null
    highs.push(high)
    lows.push(low)
    directions.push(direction)
    previousClose = candle.close
  })
  return { highs, lows, directions }
}

function aligned<T>(apiValues: (T | null)[] | undefined, fallback: (T | null)[], length: number) {
  if (apiValues?.length === length) return apiValues
  return fallback
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function seriesPoints(series: StockChartSeries, access: Awaited<ReturnType<typeof loadStockChartAccess>> | null, timeframe: Timeframe): ChartPoint[] {
  const candles = series.candles ?? []
  const length = candles.length
  const calculatedRsi = rsiValues(candles)
  const calculatedPivot = pivotSteps(candles)
  const calculatedDarvas = darvasLevels(candles)
  const calculatedFractal = fractalLevels(candles)
  const pivots = timeframe === 'daily' ? access?.dailyPivotSteps : access?.weeklyPivotSteps
  const top = timeframe === 'daily' ? access?.darvasBoxTop : access?.weeklyDarvasBoxTop
  const bottom = timeframe === 'daily' ? access?.darvasBoxBottom : access?.weeklyDarvasBoxBottom
  const fractalHigh = timeframe === 'daily' ? access?.fractalHighLevel : access?.weeklyFractalHighLevel
  const fractalLow = timeframe === 'daily' ? access?.fractalLowLevel : access?.weeklyFractalLowLevel
  const direction = timeframe === 'daily' ? access?.fractalBreakoutDirection : access?.weeklyFractalBreakoutDirection
  const calculatedEma10 = emaValues(candles, 10)
  const calculatedEma20 = emaValues(candles, 20)
  const calculatedEma50 = emaValues(candles, 50)
  const calculatedEma200 = emaValues(candles, 200)
  const rsi = aligned(series.rsi, calculatedRsi, length)
  const rsiAverage = aligned(series.rsiAverage, rollingAverage(rsi, 14), length)
  const volumeAverage = aligned(series.volumeAverage, rollingAverage(candles.map(candle => candle.volume), 20), length)

  return candles.map((candle, index) => ({
    candle,
    ema10: asNumber(series.ema10?.[index]) ?? calculatedEma10[index],
    ema20: asNumber(series.ema20?.[index]) ?? calculatedEma20[index],
    ema50: asNumber(series.ema50?.[index]) ?? calculatedEma50[index],
    ema200: asNumber(series.ema200?.[index]) ?? calculatedEma200[index],
    rsi: asNumber(rsi[index]),
    rsiAverage: asNumber(rsiAverage[index]),
    volumeAverage: asNumber(volumeAverage[index]),
    pivot: pivots?.length === length ? pivots[index] ?? null : calculatedPivot[index],
    darvasTop: top?.length === length ? asNumber(top[index]) : calculatedDarvas.top[index],
    darvasBottom: bottom?.length === length ? asNumber(bottom[index]) : calculatedDarvas.bottom[index],
    fractalHigh: fractalHigh?.length === length ? asNumber(fractalHigh[index]) : calculatedFractal.highs[index],
    fractalLow: fractalLow?.length === length ? asNumber(fractalLow[index]) : calculatedFractal.lows[index],
    fractalDirection: direction?.length === length ? direction[index] ?? null : calculatedFractal.directions[index],
  }))
}

function formatDate(value: string, weekly: boolean) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return date.toLocaleDateString('en-IN', weekly ? { month: 'short', year: '2-digit' } : { day: '2-digit', month: 'short' })
}

function formatPrice(value: number, market: 'IN' | 'US') {
  return value.toLocaleString(market === 'US' ? 'en-US' : 'en-IN', { maximumFractionDigits: market === 'US' ? 2 : 1, minimumFractionDigits: market === 'US' ? 2 : 1 })
}

function linePath(values: (number | null)[], xAt: (index: number) => number, yAt: (value: number) => number) {
  let path = ''
  let drawing = false
  values.forEach((value, index) => {
    if (value == null || !Number.isFinite(value)) { drawing = false; return }
    path += `${drawing ? 'L' : 'M'}${xAt(index).toFixed(2)},${yAt(value).toFixed(2)} `
    drawing = true
  })
  return path.trim()
}

function stepPath(values: (number | null)[], xAt: (index: number) => number, yAt: (value: number) => number) {
  let path = ''
  let previous: number | null = null
  values.forEach((value, index) => {
    if (value == null || !Number.isFinite(value)) { previous = null; return }
    if (previous == null) path += `M${xAt(index).toFixed(2)},${yAt(value).toFixed(2)} `
    else path += `L${xAt(index).toFixed(2)},${yAt(previous).toFixed(2)} L${xAt(index).toFixed(2)},${yAt(value).toFixed(2)} `
    previous = value
  })
  return path.trim()
}

function pivotSegments(points: ChartPoint[]) {
  const segments: { start: number; end: number; step: ChartPivotStep }[] = []
  let index = 0
  while (index < points.length) {
    const pivot = points[index].pivot
    if (!pivot) { index += 1; continue }
    let end = index
    while (end + 1 < points.length && points[end + 1].pivot && points[end + 1].pivot?.pp === pivot.pp) end += 1
    segments.push({ start: index, end, step: pivot })
    index = end + 1
  }
  return segments
}

function PriceChart({ points, prefs, market }: { points: ChartPoint[]; prefs: ChartPrefs; market: 'IN' | 'US' }) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [hover, setHover] = useState<{ index: number; x: number; y: number; pane: 'price' | 'rsi'; cursorY: number } | null>(null)
  const [width, setWidth] = useState(1200)
  const height = 475
  const left = 16
  const right = width - 100
  const priceTop = 20
  const priceBottom = 303
  const volumeTop = 329
  const volumeBottom = 435
  const candleArea = Math.max(1, points.length)
  const step = (right - left) / candleArea
  const xAt = (index: number) => left + step * (index + 0.5)
  const allPrices = points.flatMap(point => [point.candle.high, point.candle.low, ...prefs.emas.map(period => point[`ema${period}` as keyof ChartPoint] as number | null)])
  const validPrices = allPrices.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  const minimum = Math.min(...validPrices)
  const maximum = Math.max(...validPrices)
  const padding = Math.max((maximum - minimum) * 0.08, maximum * 0.006)
  const priceMin = minimum - padding
  const priceMax = maximum + padding
  const yPrice = (value: number) => priceBottom - ((value - priceMin) / Math.max(1, priceMax - priceMin)) * (priceBottom - priceTop)
  const volumeMax = Math.max(1, ...points.map(point => point.candle.volume), ...points.map(point => point.volumeAverage ?? 0))
  const yVolume = (value: number) => volumeBottom - (value / volumeMax) * (volumeBottom - volumeTop)
  const ticks = Array.from({ length: 6 }, (_, index) => priceMax - (priceMax - priceMin) * index / 5)
  const rsi = points.map(point => point.rsi)
  const dateIndices = [0, Math.floor((points.length - 1) * 0.25), Math.floor((points.length - 1) * 0.5), Math.floor((points.length - 1) * 0.75), points.length - 1]
  const candleWidth = Math.min(8, Math.max(2, step * 0.58))
  const pivotKeys: PivotLevel[] = ['r1', 'pp', 's1']
  const pivotColors: Record<PivotLevel, string> = { r1: '#39414f', pp: '#2f6fe0', s1: '#39414f' }
  const pivotHistory = pivotSegments(points)
  const latestPivot = points[points.length - 1]?.pivot
  const pivotTailItems = prefs.pivots && latestPivot
    ? pivotKeys.flatMap(key => {
      const value = asNumber(latestPivot[key])
      return value != null && value >= priceMin && value <= priceMax ? [{ key, value, y: yPrice(value) }] : []
    }).sort((a, b) => a.y - b.y)
    : []
  const pivotTagYs: number[] = []
  pivotTailItems.forEach(item => {
    pivotTagYs.push(Math.max(priceTop + 10, item.y, (pivotTagYs[pivotTagYs.length - 1] ?? priceTop - 12) + 22))
  })
  const pivotOverflow = Math.max(0, (pivotTagYs[pivotTagYs.length - 1] ?? priceBottom - 10) - (priceBottom - 10))
  const pivotTailLabels = pivotTailItems.map((item, index) => ({ ...item, labelY: pivotTagYs[index] - pivotOverflow }))

  useEffect(() => {
    const node = wrapRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(entries => {
      const nextWidth = Math.floor(entries[0]?.contentRect.width ?? 1200)
      if (nextWidth > 0) setWidth(current => current === nextWidth ? current : nextWidth)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const selectedPoint = hover ? points[hover.index] : null
  const tooltipLeft = hover ? Math.max(8, Math.min(hover.x + 14, (wrapRef.current?.clientWidth ?? width) - 220)) : 0
  const tooltipTop = hover ? Math.max(8, Math.min(hover.y + 12, (wrapRef.current?.clientHeight ?? height) - 100)) : 0
  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>, pane: 'price' | 'rsi') => {
    const rect = event.currentTarget.getBoundingClientRect()
    const wrapper = wrapRef.current?.getBoundingClientRect()
    if (!rect.width || !rect.height || !wrapper) return
    const viewX = (event.clientX - rect.left) / rect.width * width
    const index = Math.max(0, Math.min(points.length - 1, Math.floor((viewX - left) / step)))
    const viewY = (event.clientY - rect.top) / rect.height * (pane === 'price' ? height : 150)
    setHover({ index, x: event.clientX - wrapper.left, y: event.clientY - wrapper.top, pane, cursorY: viewY })
  }

  return <div className="stock-chart-plot-wrap" ref={wrapRef} onPointerLeave={() => setHover(null)}>
    {selectedPoint && hover && <div className="chart-hover-readout" style={{ left: tooltipLeft, top: tooltipTop }}>
      <strong>{formatDate(selectedPoint.candle.date, false)}</strong>
      <div><span>O <b>{formatPrice(selectedPoint.candle.open, market)}</b></span><span>H <b>{formatPrice(selectedPoint.candle.high, market)}</b></span><span>L <b>{formatPrice(selectedPoint.candle.low, market)}</b></span><span>C <b>{formatPrice(selectedPoint.candle.close, market)}</b></span></div>
      <div><span>Vol <b>{selectedPoint.candle.volume.toLocaleString()}</b></span><span>RSI <b>{selectedPoint.rsi == null ? '—' : selectedPoint.rsi.toFixed(1)}</b></span>{prefs.emas.slice(0, 2).map(period => <span key={period}>EMA {period} <b>{formatPrice(selectedPoint[`ema${period}` as keyof ChartPoint] as number, market)}</b></span>)}</div>
    </div>}
    <svg className="stock-chart-plot" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Candlestick price chart with volume" onPointerMove={event => handlePointerMove(event, 'price')}>
      <rect x={left} y={priceTop} width={right - left} height={priceBottom - priceTop} fill="#fff" />
      {ticks.map((tick, index) => {
        const tickY = yPrice(tick)
        const coveredByPivotTag = pivotTailLabels.some(item => Math.abs(item.labelY - tickY) < 12 || Math.abs(item.y - tickY) < 11)
        return <g key={`grid-${index}`}><line x1={left} x2={right} y1={yPrice(tick)} y2={yPrice(tick)} className="chart-grid-line" />{!coveredByPivotTag && <text x={right + 12} y={yPrice(tick) + 4} className="chart-axis-label">{formatPrice(tick, market)}</text>}</g>
      })}
      {prefs.pivots && pivotHistory.map((segment, segmentIndex) => pivotKeys.map(key => {
        const value = asNumber(segment.step[key])
        if (value == null || segment.end <= segment.start) return null
        const y = yPrice(value)
        return <line key={`pivot-${segmentIndex}-${key}`} x1={xAt(segment.start)} x2={xAt(segment.end)} y1={y} y2={y} stroke={pivotColors[key]} strokeWidth={key === 'pp' ? 1.5 : 1.15} />
      }))}
      {pivotTailLabels.map(({ key, value, y, labelY }) => <g key={`pivot-tail-${key}`} className="chart-pivot-tail">
        <line x1={xAt(points.length - 1)} x2={right + 3} y1={y} y2={y} stroke={pivotColors[key]} strokeWidth={key === 'pp' ? 1.6 : 1.25} />
        <path d={`M${right + 3},${y} H${right + 8} V${labelY}`} fill="none" stroke={pivotColors[key]} strokeWidth="1" />
        <rect x={right + 9} y={labelY - 9} width="87" height="18" rx="4" fill={pivotColors[key]} />
        <text x={right + 15} y={labelY + 3.5}>{key.toUpperCase()} {formatPrice(value, market)}</text>
      </g>)}
      {prefs.darvas && <><path d={stepPath(points.map(point => point.darvasTop), xAt, yPrice)} fill="none" stroke="#209c7d" strokeWidth="1.8" /><path d={stepPath(points.map(point => point.darvasBottom), xAt, yPrice)} fill="none" stroke="#209c7d" strokeWidth="1.8" /><path d={stepPath(points.map(point => point.darvasTop != null && point.darvasBottom != null ? (point.darvasTop + point.darvasBottom) / 2 : null), xAt, yPrice)} fill="none" stroke="#209c7d" strokeWidth="0.8" strokeDasharray="4 4" opacity="0.45" /></>}
      {prefs.fractal && <><path d={stepPath(points.map(point => point.fractalHigh), xAt, yPrice)} fill="none" stroke="#ad66c8" strokeWidth="1.25" strokeDasharray="6 4" /><path d={stepPath(points.map(point => point.fractalLow), xAt, yPrice)} fill="none" stroke="#3985cb" strokeWidth="1.25" strokeDasharray="6 4" />{points.map((point, index) => point.fractalDirection ? <path key={`fractal-${point.candle.date}`} d={point.fractalDirection === 'up' ? `M${xAt(index) - 5},${yPrice(point.candle.low) + 14} L${xAt(index)},${yPrice(point.candle.low) + 4} L${xAt(index) + 5},${yPrice(point.candle.low) + 14} Z` : `M${xAt(index) - 5},${yPrice(point.candle.high) - 14} L${xAt(index)},${yPrice(point.candle.high) - 4} L${xAt(index) + 5},${yPrice(point.candle.high) - 14} Z`} fill={point.fractalDirection === 'up' ? '#179b72' : '#c34b59'} /> : null)}</>}
      {prefs.emas.map(period => <path key={`ema-${period}`} d={linePath(points.map(point => point[`ema${period}` as keyof ChartPoint] as number | null), xAt, yPrice)} fill="none" stroke={emaColors[period]} strokeWidth={period === 200 ? 1.55 : 1.65} opacity="0.95" />)}
      {points.map((point, index) => {
        const candle = point.candle
        const rising = candle.close >= candle.open
        const color = rising ? '#1ba77d' : '#e35862'
        const candleY = yPrice(Math.max(candle.open, candle.close))
        const candleHeight = Math.max(1.4, Math.abs(yPrice(candle.open) - yPrice(candle.close)))
        return <g key={candle.date}>
          <line x1={xAt(index)} x2={xAt(index)} y1={yPrice(candle.high)} y2={yPrice(candle.low)} stroke={color} strokeWidth="1.1" />
          <rect x={xAt(index) - candleWidth / 2} y={candleY} width={candleWidth} height={candleHeight} fill={color} />
          <rect x={xAt(index) - candleWidth / 2} y={yVolume(candle.volume)} width={candleWidth} height={volumeBottom - yVolume(candle.volume)} fill={color} opacity="0.86" />
        </g>
      })}
      {hover && hover.pane === 'price' && <g className="chart-crosshair"><line x1={xAt(hover.index)} x2={xAt(hover.index)} y1={priceTop} y2={volumeBottom} /><line x1={left} x2={right} y1={hover.cursorY} y2={hover.cursorY} /><circle cx={xAt(hover.index)} cy={yPrice(points[hover.index].candle.close)} r="3.5" /></g>}
      <path d={linePath(points.map(point => point.volumeAverage), xAt, yVolume)} fill="none" stroke="#18231f" strokeWidth="1.2" />
      <line x1={left} x2={right} y1={volumeTop} y2={volumeTop} className="chart-volume-separator" />
      <text x={left + 4} y={priceTop + 15} className="chart-subplot-label">PRICE</text>
      <text x={left + 4} y={volumeTop + 14} className="chart-subplot-label">VOLUME</text>
      {dateIndices.filter((index, position) => index >= 0 && dateIndices.indexOf(index) === position).map(index => <text key={`date-${index}`} x={xAt(index)} y={height - 9} textAnchor="middle" className="chart-axis-label">{points[index] ? formatDate(points[index].candle.date, false) : ''}</text>)}
    </svg>
    <div className="stock-chart-date-row">{dateIndices.filter((index, position) => index >= 0 && dateIndices.indexOf(index) === position).map(index => <span key={`date-mobile-${index}`}>{points[index] ? formatDate(points[index].candle.date, false) : ''}</span>)}</div>
    <div className="stock-chart-rsi-wrap">
      <svg className="stock-chart-rsi" viewBox={`0 0 ${width} 150`} preserveAspectRatio="none" role="img" aria-label="RSI 14 and RSI moving average" onPointerMove={event => handlePointerMove(event, 'rsi')}>
        <rect x={left} y="16" width={right - left} height="113" fill="#fff" />
        <rect x={left} y="50" width={right - left} height="45" fill="#edf8f1" />
        {[30, 50, 70].map(level => { const y = 129 - level / 100 * 113; return <g key={level}><line x1={left} x2={right} y1={y} y2={y} className={level === 50 ? 'chart-rsi-mid' : 'chart-grid-line'} /><text x={right + 12} y={y + 4} className="chart-axis-label">{level}</text></g> })}
        <path d={linePath(rsi, xAt, value => 129 - value / 100 * 113)} fill="none" stroke="#5587e2" strokeWidth="1.6" />
        <path d={linePath(points.map(point => point.rsiAverage), xAt, value => 129 - value / 100 * 113)} fill="none" stroke="#efa22e" strokeWidth="1.6" />
        {hover && hover.pane === 'rsi' && <g className="chart-crosshair"><line x1={xAt(hover.index)} x2={xAt(hover.index)} y1="16" y2="129" /><line x1={left} x2={right} y1={hover.cursorY} y2={hover.cursorY} /></g>}
        <text x={left + 8} y="13" className="chart-rsi-legend"><tspan fill="#5587e2">━ RSI 14</tspan><tspan dx="16" fill="#efa22e">━ RSI 14 MA</tspan></text>
      </svg>
    </div>
  </div>
}

function ChartCheckbox({ label, checked, color, onChange }: { label: string; checked: boolean; color?: string; onChange: () => void }) {
  return <label className="chart-option"><input type="checkbox" checked={checked} onChange={onChange} style={color ? { accentColor: color } : undefined} /><span>{label}</span></label>
}

function StockChartModal({ stock, companyName, market, kind = 'stock', previousSymbol, nextSymbol, onNavigate, onClose }: ChartModalProps) {
  const [chart, setChart] = useState<StockChartResponse | null>(null)
  const [access, setAccess] = useState<Awaited<ReturnType<typeof loadStockChartAccess>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [chartError, setChartError] = useState<string | null>(null)
  const [prefs, setPrefs] = useState<ChartPrefs>(readPrefs)

  useEffect(() => {
    const controller = new AbortController()
    setChart(null)
    setAccess(null)
    setLoading(true)
    setChartError(null)
    const loadChart = kind === 'index' ? loadIndexChart : loadStockChart
    const loadChartAccess = kind === 'index' ? loadIndexChartAccess : loadStockChartAccess
    loadChart(stock.symbol, controller.signal, market)
      .then(result => setChart(result))
      .catch(error => { if (!controller.signal.aborted) setChartError(error instanceof Error ? error.message : 'Unable to load chart data') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    loadChartAccess(stock.symbol, controller.signal, market)
      .then(result => setAccess(result))
      .catch(() => undefined)
    return () => controller.abort()
  }, [kind, market, stock.symbol])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && previousSymbol) onNavigate(previousSymbol)
      if (event.key === 'ArrowRight' && nextSymbol) onNavigate(nextSymbol)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nextSymbol, onClose, onNavigate, previousSymbol])

  const series = prefs.timeframe === 'daily' ? chart : chart?.weekly
  const points = useMemo(() => series ? seriesPoints(series, access, prefs.timeframe) : [], [access, prefs.timeframe, series])
  const visiblePoints = useMemo(() => {
    const months = prefs.range === '3M' ? 3 : prefs.range === '6M' ? 6 : 12
    const candlesPerMonth = prefs.timeframe === 'daily' ? 21 : 4.35
    return points.slice(-Math.max(1, Math.ceil(months * candlesPerMonth)))
  }, [points, prefs.range, prefs.timeframe])
  const lastPoint = points[points.length - 1]
  const lastRsi = lastPoint?.rsi
  const weeklyRsiValues = chart?.weekly.rsi ?? []
  const weeklyRsiValue = weeklyRsiValues[weeklyRsiValues.length - 1]
  const previousClose = points.length > 1 ? points[points.length - 2].candle.close : null
  const latestChange = previousClose && lastPoint ? ((lastPoint.candle.close - previousClose) / previousClose) * 100 : stock.chg1d
  const currencySymbol = market === 'US' ? '$' : '₹'
  const marketCap = market === 'US' ? (stock.marketCapUsd ?? 0) / 1_000_000_000 : stock.marketCapCr ?? 0
  const instrumentSubtitle = kind === 'index'
    ? `${companyName} · ${market === 'US' ? 'US market index' : 'Indian market index'}`
    : `${companyName} · ${stock.sector ?? 'Equity'} · M.Cap ${currencySymbol}${marketCap.toLocaleString(market === 'US' ? 'en-US' : 'en-IN', { maximumFractionDigits: 0 })}${market === 'US' ? 'B' : ' Cr'}`
  const pivotName = lastPoint?.pivot && lastPoint.candle.close > (lastPoint.pivot.r2 ?? Number.POSITIVE_INFINITY) ? 'R2' : lastPoint?.pivot && lastPoint.candle.close > (lastPoint.pivot.r1 ?? Number.POSITIVE_INFINITY) ? 'R1' : lastPoint?.pivot && lastPoint.candle.close > (lastPoint.pivot.pp ?? Number.POSITIVE_INFINITY) ? 'PP' : 'S1'

  const setPref = <K extends keyof ChartPrefs>(key: K, value: ChartPrefs[K]) => setPrefs(current => ({ ...current, [key]: value }))
  const toggleEma = (period: number) => setPrefs(current => ({ ...current, emas: current.emas.includes(period) ? current.emas.filter(value => value !== period) : [...current.emas, period].sort((a, b) => a - b) }))
  const savePrefs = () => {
    try { localStorage.setItem(prefsKey, JSON.stringify(prefs)) } catch { /* Private browsing can block local storage. */ }
  }
  const resetPrefs = () => setPrefs(defaultPrefs)

  return <div className="stock-chart-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="stock-chart-dialog" role="dialog" aria-modal="true" aria-label={`${companyName} chart`}>
      <header className="stock-chart-brandbar"><div className="stock-chart-brand"><img src={`${import.meta.env.BASE_URL}veltrix-logo.svg`} alt="VELTRIX" /></div><div className="stock-chart-head-actions"><span className="chart-count">{kind === 'index' ? 'INDEX' : stock.symbol}</span><button type="button" className="chart-close-button" aria-label="Close chart" onClick={onClose}>×</button></div></header>
      <div className="stock-chart-summary"><div className="stock-chart-identity"><div><h2>{stock.symbol}</h2><span>{instrumentSubtitle}</span></div><div className="stock-chart-quote"><strong>{currencySymbol}{lastPoint ? formatPrice(lastPoint.candle.close, market) : '—'}</strong><b className={(latestChange ?? 0) >= 0 ? 'chart-positive' : 'chart-negative'}>{latestChange == null ? '—' : `${latestChange > 0 ? '+' : ''}${latestChange.toFixed(2)}%`}</b><small>{lastPoint?.candle.date ?? stock.candleDate}</small></div></div>
        <div className="stock-chart-metrics"><span>D: RSI {lastRsi == null ? '—' : lastRsi.toFixed(1)}</span><span>W: RSI {weeklyRsiValue == null ? '—' : weeklyRsiValue.toFixed(1)}</span><span className="chart-metric-pivot">D: {pivotName}</span>{kind === 'stock' && <span className="chart-metric-high">52W High: {stock.w52HighDist == null ? '—' : `${stock.w52HighDist.toFixed(1)}%`}</span>}</div>
      </div>
      <div className="stock-chart-toolbar">
        <button type="button" className="chart-nav-button" disabled={!previousSymbol} aria-label="Previous stock" onClick={() => previousSymbol && onNavigate(previousSymbol)}>‹</button>
        <div className="chart-control-group timeframe-group"><button type="button" className={prefs.timeframe === 'daily' ? 'active' : ''} onClick={() => setPref('timeframe', 'daily')}>D</button><button type="button" className={prefs.timeframe === 'weekly' ? 'active' : ''} onClick={() => setPref('timeframe', 'weekly')}>W</button></div>
        <div className="chart-control-group range-group">{(['3M', '6M', '12M'] as const).map(range => <button type="button" key={range} className={prefs.range === range ? 'active' : ''} onClick={() => setPref('range', range)}>{range}</button>)}</div>
        <ChartCheckbox label="Pivot" checked={prefs.pivots} onChange={() => setPref('pivots', !prefs.pivots)} />
        <ChartCheckbox label="VeltrixBox" checked={prefs.darvas} onChange={() => setPref('darvas', !prefs.darvas)} />
        <ChartCheckbox label="Fractal" checked={prefs.fractal} onChange={() => setPref('fractal', !prefs.fractal)} />
        {[10, 20, 50, 200].map(period => <ChartCheckbox key={period} label={String(period)} color={emaColors[period]} checked={prefs.emas.includes(period)} onChange={() => toggleEma(period)} />)}
        <button type="button" className="chart-tool-icon" onClick={savePrefs} title="Save as default chart view" aria-label="Save chart settings">▣</button>
        <button type="button" className="chart-tool-icon" onClick={resetPrefs} title="Reset chart settings" aria-label="Reset chart settings">↺</button>
        <button type="button" className="chart-nav-button chart-nav-next" disabled={!nextSymbol} aria-label="Next stock" onClick={() => nextSymbol && onNavigate(nextSymbol)}>›</button>
      </div>
      {loading ? <div className="stock-chart-state">Loading {stock.symbol} chart…</div> : chartError ? <div className="stock-chart-state stock-chart-error">{chartError}</div> : visiblePoints.length === 0 ? <div className="stock-chart-state">No candle history is available for {stock.symbol}.</div> : <>
        <div className="stock-chart-content"><PriceChart points={visiblePoints} prefs={prefs} market={market} /><div className="stock-chart-legend">{prefs.emas.map(period => <span key={period}><i style={{ background: emaColors[period] }} />EMA {period}</span>)}<span><i className="legend-volume" />Volume</span><span><i className="legend-volume-average" />Vol MA</span></div></div>
      </>}
    </section>
  </div>
}

export default StockChartModal
