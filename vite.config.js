import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => ({
  plugins: [vue()],
  base: mode === 'test' ? '/moov-events-scan-test/' : '/moov-events-scan/',
  build: {
    outDir: mode === 'test' ? 'dist-test' : 'dist-prod',
    minify: mode !== 'test',
    // The decoder travels inside the script: network filters may refuse .wasm files.
    assetsInlineLimit: (file) => (file.endsWith('.wasm') ? true : undefined),
  },
}))
