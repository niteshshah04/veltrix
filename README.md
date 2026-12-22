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

`public/nseCompanyNames.json` supplements the API’s abbreviated names with full company names from the [NSE equity list](https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv). API names remain as a fallback for symbols absent from that list.

The Sectors tab loads `/api/sector-indices`, `/api/sector-indices/constituents`, `/api/sector-cmf`, `/api/sector-share/history?limit=15`, and `/api/user/index-watchlist` when opened. The watchlist endpoint requires a signed-in session. The supplied APIs do not include mutual fund flow data or historical stock advance/decline data, so those views identify the missing data instead of presenting estimates as source values.

The public API is same-origin on Screening Mantis and does not provide cross-origin browser access. The Vite proxy is for local development. A deployed app needs an equivalent server-side `/api` reverse proxy pointed at `https://screeningmantis.com`.

## Deploy to GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds and deploys the app when changes are pushed to `main`. In the repository's Pages settings, choose **GitHub Actions** as the build and deployment source. Vite uses relative asset paths so the site works from a project path such as `https://niteshshah04.github.io/VELTRIX/`.

GitHub Pages only serves static files; it does not run the Vite API proxy. To enable market data, configure a repository Actions variable named `VITE_API_BASE_URL` with the origin of a server-side `/api` proxy that permits requests from the Pages domain. Without that proxy, the site UI deploys but live market data remains unavailable.

Create a production build with `npm run build`, then preview it with `npm run preview`.
