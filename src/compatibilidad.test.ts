import { describe, expect, it } from 'vitest'

/** Hay teléfonos con un WebView antiguo (el del autor, Chrome 103), y esto ni Vite ni Tailwind lo traducen: se ignora sin avisar. */
const FALTAN = {
  'dvh, svh y lvh (Chrome 108): usa vh': /\d[dsl]vh\b|-[dsl]vh\b/,
  ':has() (Chrome 105)': /:has\(|\bhas-\[/,
  'color-mix() (Chrome 111): calcula el color en temas.css': /color-mix\(/,
  'opacidad en el color, como bg-felpa/50 (Chrome 111): usa opacity o --medio':
    /-(?:estuche|felpa|costura|laton|hueso|polvo|palisandro|afinado|alto|velo|foco|medio)(?:-2)?\/\d/,
  'translate-*, rotate-* y scale-* (Chrome 104): usa transform-[…]': /["'`\s:]-?(?:translate|rotate|scale)-(?:[xyz]-)?(?:\d|px|full|\[)/,
  '@container (Chrome 105)': /@container/,
}

const archivos = import.meta.glob<string>(['./**/*.{ts,tsx,css}', '!./**/*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true })
const sinComentarios = (texto: string) => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')

describe('compatibilidad con WebView antiguos', () => {
  it('lee los componentes y los estilos', () => {
    expect(archivos['./App.tsx']).toContain('<header')
    expect(archivos['./index.css']).toContain('@theme')
  })

  it.each(Object.entries(FALTAN))('no usa %s', (_, patron) => {
    const usos = Object.entries(archivos).filter(([, texto]) => patron.test(sinComentarios(texto))).map(([ruta]) => ruta)
    expect(usos).toEqual([])
  })
})
