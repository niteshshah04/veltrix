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
}

// GitHub Pages has no signed-in user session. Keep the index watchlist empty
// there while local development can continue using the Vite API proxy.
await writeFile(path.join(outputDirectory, 'index-watchlist.json'), '{}\n')
console.log('Saved index-watchlist.json (empty on static hosting)')
