/**
 * Copia opcional de las preferencias en Supabase. localStorage manda siempre:
 * si la nube falla o no está configurada, la aplicación no se entera.
 */
import { Capacitor } from '@capacitor/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { alCambiarPreferencias, guardarMarca, leerMarca } from './marca'
import { aplicarPreferencias, obtenerEstado } from './practiceStore'
import { CLAVE_SESION, crearCliente, googleNativo, haySesion, nubeDisponible } from './supabase'
import { buscarTema, cambiarTema, temaActual } from './tema'

export interface EstadoNube {
  conSesion: boolean
  etiqueta: 'local' | 'sincronizando' | 'sincronizado'
}

const ESPERA = 1500
/** En Android, Google vuelve a la aplicación por este enlace (AndroidManifest.xml y Supabase). */
const RETORNO = 'com.akogi.app://login-callback'
const nativa = Capacitor.isNativePlatform()

let estado: EstadoNube = { conSesion: false, etiqueta: 'local' }
let usuario: string | null = null
let cliente: Promise<SupabaseClient> | null = null
let temporizador = 0
let turno = 0 // solo la operación más reciente cambia la etiqueta
const oyentes = new Set<() => void>()

export const estadoNube = () => estado
export const suscribirNube = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
function publicar(etiqueta: EstadoNube['etiqueta']) {
  estado = { conSesion: usuario !== null, etiqueta }
  oyentes.forEach((f) => f())
}

async function subir(id: string) {
  const { nombre, meta, registroAutomatico } = obtenerEstado().datos
  const fecha = leerMarca() ?? new Date().toISOString()
  const { error } = await (await conectar()).from('profiles').upsert({
    id,
    display_name: nombre,
    daily_goal_min: meta,
    theme: temaActual(),
    auto_track: registroAutomatico,
    updated_at: fecha,
  })
  if (error) throw error
  if (usuario === id && !leerMarca()) guardarMarca(fecha)
}

/** Se queda con lo más reciente: la nube o este navegador. */
async function conciliar(id: string) {
  const { data, error } = await (await conectar())
    .from('profiles')
    .select('display_name, daily_goal_min, theme, auto_track, updated_at')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (usuario !== id) return
  const remota = Date.parse(data?.updated_at ?? '') || 0
  const local = Date.parse(leerMarca() ?? '') || 0
  if (!data || local > remota) return subir(id)
  if (local === remota) return

  aplicarPreferencias({ nombre: data.display_name, meta: data.daily_goal_min, registroAutomatico: data.auto_track })
  const tema = buscarTema(data.theme)
  if (tema) cambiarTema(tema, false)
  guardarMarca(data.updated_at)
}

async function sincronizar(operacion: (id: string) => Promise<void>) {
  if (!usuario) return
  const mio = ++turno
  publicar('sincronizando')
  let etiqueta: EstadoNube['etiqueta'] = 'sincronizado'
  try {
    await operacion(usuario)
  } catch {
    etiqueta = 'local' // se reintenta con el próximo cambio o al volver a abrir
  }
  if (mio === turno) publicar(etiqueta)
}

/** Con la ventana de cuentas de Android si está configurada; si no, o si falla, por el navegador. Devuelve false si se cancela. */
export async function entrarConGoogle() {
  const { auth } = await conectar()
  if (nativa && googleNativo) {
    const { pedirCuentaGoogle } = await import('./googleNativo')
    const acceso = await pedirCuentaGoogle().catch(() => null)
    if (acceso === 'cancelado') return false
    if (acceso && !(await auth.signInWithIdToken({ provider: 'google', ...acceso })).error) return true
  }
  const { data, error } = await auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: nativa ? RETORNO : window.location.origin + window.location.pathname,
      skipBrowserRedirect: nativa,
    },
  })
  if (error) throw error
  // Google no permite entrar desde un WebView: se abre en el navegador del sistema.
  if (nativa) await (await import('@capacitor/browser')).Browser.open({ url: data.url! })
  return true
}

/** Cambia el código que trae el enlace por la sesión; onAuthStateChange hace el resto. */
async function completarAcceso(enlace: string) {
  if (!enlace.startsWith(RETORNO)) return
  const codigo = new URL(enlace).searchParams.get('code')
  if (codigo) await (await conectar()).auth.exchangeCodeForSession(codigo)
}

export async function salir() {
  // Con todo a salvo, la marca se olvida: así no pisa los datos de otra cuenta que entre después.
  const aSalvo = estado.etiqueta === 'sincronizado'
  const { error } = await (await conectar()).auth.signOut({ scope: 'local' })
  if (error) throw error
  if (aSalvo) guardarMarca(null)
}

/** Carga Supabase una sola vez, y solo cuando hace falta. */
function conectar() {
  cliente ??= crearCliente().then(
    (supabase) => {
      // Supabase repite SIGNED_IN al volver a la pestaña; solo interesa el cambio de usuario.
      supabase.auth.onAuthStateChange((_evento, sesion) => {
        const id = sesion?.user.id ?? null
        if (id === usuario) return
        usuario = id
        turno++
        clearTimeout(temporizador)
        if (id) void sincronizar(conciliar)
        else publicar('local')
      })
      return supabase
    },
    (error) => {
      cliente = null // sin conexión: se podrá volver a intentar
      throw error
    },
  )
  return cliente
}

const conectarSiHaySesion = () => {
  if (haySesion()) conectar().catch(() => {})
}
conectarSiHaySesion()
if (nativa && nubeDisponible)
  void import('@capacitor/app').then(({ App }) =>
    App.addListener('appUrlOpen', ({ url }) => void completarAcceso(url).catch(() => {})),
  )
window.addEventListener('storage', (e) => {
  if (e.key && e.key === CLAVE_SESION) conectarSiHaySesion() // sesión iniciada en otra ventana
})

alCambiarPreferencias(() => {
  if (!usuario) return
  turno++
  publicar('sincronizando')
  clearTimeout(temporizador)
  temporizador = window.setTimeout(() => void sincronizar(subir), ESPERA)
})
