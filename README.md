# VELTRIX

A React + TypeScript market dashboard built with Material UI and Vite.

## Get started

```sh
npm install
npm run dev
```

The dev server proxies these read-only requests to Screening Mantis:

- `/api/scanner/snapshot` for stock screening rows
- `/api/sector-indices` for index prices and daily changes
- `/api/breadth/history?limit=365` for market breadth cards
- `/api/universe` for universe symbols and fallback company names

Switching the market selector to US loads `/api/us/scanner/snapshot`, `/api/us/sector-indices`, `/api/us/breadth/history?limit=365`, `/api/us/universe`, `/api/us/market/trading-dates`, and `/api/us/availability`. The trading calendar supplies the displayed US session date, and availability flags when the feed is disabled. On GitHub Pages, the deployment workflow downloads both market snapshots and the browser selects the matching files locally. `/api/user/entitlement` is session-specific and is not used by this public market-data view.

`public/nseCompanyNames.json` supplements the API’s abbreviated names with full company names from the [NSE equity list](https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv). API names remain as a fallback for symbols absent from that list.

The Sectors tab loads `/api/sector-indices`, `/api/sector-indices/constituents`, `/api/sector-cmf`, `/api/sector-share/history?limit=15`, and `/api/user/index-watchlist` when opened. The watchlist endpoint requires a signed-in session. The supplied APIs do not include mutual fund flow data or historical stock advance/decline data, so those views identify the missing data instead of presenting estimates as source values.

The public API is same-origin on Screening Mantis and does not provide cross-origin browser access. GitHub Pages cannot run the Vite proxy, so the Pages workflow fetches public API snapshots and stock chart history server-side before building. It stores Indian chart history under `/data/charts/`, US chart history under `/data/us-charts/`, and available US chart-access overlays under `/data/us-chart-access/`; the browser loads these files by market and ticker. When US chart-access data is unavailable for a symbol, chart overlays are calculated from candle history. Data refreshes on each deployment and weekdays at 10:15 UTC. The signed-in index watchlist remains empty on static hosting.

## Deploy to GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds and deploys the app when changes are pushed to `main`. In the repository's Pages settings, choose **GitHub Actions** as the build and deployment source. Vite uses relative asset paths so the site works from a project path such as `https://niteshshah04.github.io/VELTRIX/`.

GitHub Pages only serves static files; it does not run the Vite API proxy. The Pages workflow downloads the public market and chart data before building, so no browser API proxy or repository variable is needed.

Create a production Pages build with `npm run build:pages`, then preview it with `npm run preview`. `npm run build` creates the app bundle without fetching the Pages data files.
