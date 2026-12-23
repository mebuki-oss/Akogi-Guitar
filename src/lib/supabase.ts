import type { SupabaseClient } from '@supabase/supabase-js'

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL
const clave: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY

/** false si falta la configuración: la aplicación funciona igual, sin nube. */
export const nubeDisponible = Boolean(url && clave && URL.canParse(url))

/** Identificador del cliente web de Google; sin él, Android entra por el navegador. */
export const googleNativo: string | undefined = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID

// El mismo nombre que usa Supabase por defecto, para saber si hay sesión sin cargar la biblioteca.
export const CLAVE_SESION = nubeDisponible ? `sb-${new URL(url!).hostname.split('.')[0]}-auth-token` : ''

/** Hay una sesión guardada, o se vuelve de Google con el código de acceso. */
export function haySesion() {
  if (!nubeDisponible) return false
  try {
    return localStorage.getItem(CLAVE_SESION) !== null || new URLSearchParams(location.search).has('code')
  } catch {
    return false
  }
}

/** La biblioteca va en su propio archivo: quien no usa la nube no la descarga. */
export async function crearCliente(): Promise<SupabaseClient> {
  const { createClient } = await import('@supabase/supabase-js')
  return createClient(url!, clave!, { auth: { flowType: 'pkce', storageKey: CLAVE_SESION } })
}
