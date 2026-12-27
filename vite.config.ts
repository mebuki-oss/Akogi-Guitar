/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Solo se ejecuta el código de Akogi y solo se habla con su Supabase, aunque algo se colara en la página. */
const politica = (nube: string): Plugin => ({
  name: 'politica-de-contenido',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => {
      const propios = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map(([, codigo]) => `'sha256-${createHash('sha256').update(codigo).digest('base64')}'`)
      const content = [
        "default-src 'self'",
        `script-src 'self' ${propios.join(' ')}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        `connect-src 'self' ${nube}`,
        "worker-src 'self' blob:", // el reloj de Tone.js
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ].join('; ')
      return html.replace('<meta charset="UTF-8" />', `$&\n    <meta http-equiv="Content-Security-Policy" content="${content.trim()}" />`)
    },
  },
})

export default defineConfig(({ command, mode }) => {
  const nube = loadEnv(mode, process.cwd()).VITE_SUPABASE_URL
  return {
    plugins: [react(), tailwindcss(), politica(nube && URL.canParse(nube) ? new URL(nube).origin : '')],
    // Panel de desarrollo: solo en `npm run dev` y `npm run build:dev`.
    define: { __PANEL__: JSON.stringify(command === 'serve' || mode === 'panel') },
    // Hay teléfonos con un WebView de hace años. Lo que esto no puede traducir lo vigila src/compatibilidad.test.ts.
    build: { target: 'chrome99', chunkSizeWarningLimit: 800 },
    test: {
      environment: 'happy-dom',
      include: ['src/**/*.test.{ts,tsx}'],
      unstubGlobals: true,
      css: true, // sin esto llegan vacíos a compatibilidad.test.ts
      // Una nube inventada: las pruebas nunca hablan con la de verdad, aunque haya un .env.
      env: { VITE_SUPABASE_URL: 'https://pruebas.invalid', VITE_SUPABASE_ANON_KEY: 'clave-de-prueba', VITE_GOOGLE_WEB_CLIENT_ID: '', VITE_CORREO: 'hola@pruebas.invalid' },
    },
  }
})
