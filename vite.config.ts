import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
    // Vite stores the dev server lock inside cacheDir.
    cacheDir: mode === 'studio' ? 'node_modules/.vite-studio' : 'node_modules/.vite',
    server: { host: 'localhost', port: 8080, strictPort: true },
    devtools: {
        apply: 'serve',
    },
}))
