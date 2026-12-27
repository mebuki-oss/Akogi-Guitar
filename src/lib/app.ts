import { version } from '../../package.json'

/** Marca y crédito: iguales en todos los idiomas. */
export const NOMBRE = 'Akogi: Guitar Tuner & Chords'
export const CREDITO = 'By rottioris / Mebuki'
export const VERSION = version
/** Página de docs/privacidad.html; cada idioma tiene su sección (#es, #en, #pt, #ja). */
export const POLITICA = 'https://mebuki-oss.github.io/Akogi-Guitar/privacidad.html'
/** Adonde se escriben los reportes. Se pone en .env; sin él, un reporte solo se puede copiar. */
export const CORREO: string | undefined = import.meta.env.VITE_CORREO
