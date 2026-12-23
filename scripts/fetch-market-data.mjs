import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const apiOrigin = (process.env.SCREENINGMANTIS_API_ORIGIN ?? 'https://screeningmantis.com').replace(/\/+$/, '')
const outputDirectory = fileURLToPath(new URL('../public/data/', import.meta.url))
const endpoints = {
  'scanner-snapshot.json': '/api/scanner/snapshot',
  'sector-indices.json': '/api/sector-indices',
  'breadth-history.json': '/api/breadth/history?limit=365',
  'universe.json': '/api/universe',
  'sector-constituents.json': '/api/sector-indices/constituents',
  'sector-cmf.json': '/api/sector-cmf',
  'sector-share-history.json': '/api/sector-share/history?limit=15',
  'us-scanner-snapshot.json': '/api/us/scanner/snapshot',
  'us-sector-indices.json': '/api/us/sector-indices',
  'us-breadth-history.json': '/api/us/breadth/history?limit=365',
  'us-universe.json': '/api/us/universe',
  'us-sector-cmf.json': '/api/us/sector-cmf',
  'us-sector-share-history.json': '/api/us/sector-share/history?limit=15',
  'us-trading-dates.json': '/api/us/market/trading-dates',
  'us-availability.json': '/api/us/availability',
}

await mkdir(outputDirectory, { recursive: true })
const chartSymbols = new Set()

for (const [fileName, endpoint] of Object.entries(endpoints)) {
  const response = await fetch(`${apiOrigin}${endpoint}`, {
    headers: {
      Accept: 'application/json',
      Referer: endpoint.startsWith('/api/us/') ? 'https://screeningmantis.com/us' : 'https://screeningmantis.com/',
      'User-Agent': 'Mozilla/5.0 (compatible; VELTRIX-Pages/1.0)',
    },
    signal: AbortSignal.timeout(30_000),
  })

  if (!response.ok) {
    throw new Error(`Market data request ${endpoint} failed (${response.status})`)
  }

  const data = await response.json()
  await writeFile(path.join(outputDirectory, fileName), `${JSON.stringify(data)}\n`)
  console.log(`Saved ${fileName}`)
  if (fileName === 'scanner-snapshot.json' || fileName === 'us-scanner-snapshot.json') {
    for (const row of data.snapshot?.results ?? []) {
      if (typeof row.symbol === 'string' && row.symbol) chartSymbols.add(row.symbol)
    }
  }
}

const chartDirectory = path.join(outputDirectory, 'charts')
await mkdir(chartDirectory, { recursive: true })
const configuredChartLimit = Number.parseInt(process.env.CHART_PREFETCH_LIMIT ?? '', 10)
const allChartSymbols = [...chartSymbols]
const symbols = Number.isFinite(configuredChartLimit) && configuredChartLimit > 0
  ? allChartSymbols.slice(0, configuredChartLimit)
  : allChartSymbols
let nextChartStartAt = 0
let chartCursor = 0
let chartCompleted = 0
const chartFailures = []
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
const chartFileKey = symbol => encodeURIComponent(symbol).replace(/%/g, '_')

async function fetchChart(symbol) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const now = Date.now()
    const scheduledAt = Math.max(now, nextChartStartAt)
    nextChartStartAt = scheduledAt + 125
    if (scheduledAt > now) await pause(scheduledAt - now)

    const response = await fetch(`${apiOrigin}/api/stocks/${encodeURIComponent(symbol)}/chart`, {
      headers: {
        Accept: 'application/json',
        Referer: 'https://screeningmantis.com/',
        'User-Agent': 'Mozilla/5.0 (compatible; VELTRIX-Pages/1.0)',
      },
      signal: AbortSignal.timeout(30_000),
    })

    if (response.status === 429 && attempt < 3) {
      const retryAfter = Number.parseInt(response.headers.get('retry-after') ?? '60', 10)
      await pause(Math.max(1, retryAfter) * 1000)
      continue
    }
    // Some scanner rows contain symbols the chart service does not recognize
    // (for example, class shares such as BH.A). Those stocks can still appear
    // in the scanner, so save an empty chart and let the UI show its empty state.
    if ([400, 404, 422].includes(response.status)) {
      const unavailable = { symbol, candles: [], weekly: { candles: [] } }
      await writeFile(path.join(chartDirectory, `${chartFileKey(symbol)}.json`), `${JSON.stringify(unavailable)}\n`)
      chartCompleted += 1
      if (chartCompleted % 100 === 0 || chartCompleted === symbols.length) {
        console.log(`Saved chart data for ${chartCompleted}/${symbols.length} stocks`)
      }
      return
    }
    if (!response.ok) throw new Error(`Chart request for ${symbol} failed (${response.status})`)

    const data = await response.json()
    await writeFile(path.join(chartDirectory, `${chartFileKey(symbol)}.json`), `${JSON.stringify(data)}\n`)
    chartCompleted += 1
    if (chartCompleted % 100 === 0 || chartCompleted === symbols.length) {
      console.log(`Saved chart data for ${chartCompleted}/${symbols.length} stocks`)
    }
    return
  }
  throw new Error(`Chart request for ${symbol} exhausted its retries`)
}

async function chartWorker() {
  while (chartCursor < symbols.length) {
    const symbol = symbols[chartCursor]
    chartCursor += 1
    try {
      await fetchChart(symbol)
    } catch (error) {
      chartFailures.push(error instanceof Error ? error.message : `Chart request for ${symbol} failed`)
    }
  }
}

console.log(`Fetching chart history for ${symbols.length} stocks`)
await Promise.all(Array.from({ length: Math.min(8, symbols.length) }, () => chartWorker()))
if (chartFailures.length > 0) {
  throw new Error(`${chartFailures.length} chart history requests failed. First failure: ${chartFailures[0]}`)
}

// GitHub Pages has no signed-in user session. Keep the index watchlist empty
// there while local development can continue using the Vite API proxy.
await writeFile(path.join(outputDirectory, 'index-watchlist.json'), '{}\n')
console.log('Saved index-watchlist.json (empty on static hosting)')
