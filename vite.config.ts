import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

const screeningMantisApi = {
  target: 'https://screeningmantis.com',
  changeOrigin: true,
  secure: true,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; ScreenMantisDashboard/1.0)',
    Referer: 'https://screeningmantis.com/',
    Accept: 'application/json',
  },
}

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    proxy: {
      '/api': screeningMantisApi,
    },
  },
})
