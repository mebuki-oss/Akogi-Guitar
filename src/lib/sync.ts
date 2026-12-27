/**
 * Copia opcional de las preferencias y el progreso en Supabase. localStorage manda siempre:
 * si la nube falla o no está configurada, la aplicación no se entera.
 */
import { Capacitor } from '@capacitor/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { anotarFallo } from './diagnostics'
import { alCambiar, guardarCuenta, guardarMarca, leerCuenta, leerMarca } from './marca'
import { aplicarPreferencias, aplicarProgreso, leerProgreso, obtenerEstado } from './practiceStore'
import { DE_PRUEBA, fusionar, mismoProgreso, posteriorA, type Progreso } from './progreso'
import { CLAVE_SESION, crearCliente, googleNativo, haySesion, nubeDisponible } from './supabase'
import { buscarTema, cambiarTema, temaActual } from './tema'

export interface EstadoNube {
  conSesion: boolean
  etiqueta: 'local' | 'sincronizando' | 'sincronizado'
}

const ESPERA = 1500
const LIMITE = 15_000
/** Al volver a la aplicación se mira si otro dispositivo cambió algo, como mucho cada minuto. */
const REPASO = 60_000
/** En Android, Google vuelve a la aplicación por este enlace (AndroidManifest.xml y Supabase). */
const RETORNO = 'com.akogi.app://login-callback'
const nativa = Capacitor.isNativePlatform()

let estado: EstadoNube = { conSesion: false, etiqueta: 'local' }
let usuario: string | null = null
let cliente: Promise<SupabaseClient> | null = null
let temporizador = 0
let cola = Promise.resolve()
let ultima = 0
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

/**
 * Junta este dispositivo con la nube y guarda el resultado en los dos sitios.
 * En las preferencias vale lo más reciente; las sesiones y la rutina se fusionan (progreso.ts).
 */
async function conciliar(id: string) {
  const perfiles = (await conectar()).from('profiles')
  const { data, error } = await perfiles
    .select('display_name, daily_goal_min, theme, auto_track, updated_at, progress')
    .eq('id', id)
    .abortSignal(AbortSignal.timeout(LIMITE))
    .maybeSingle()
  if (error) throw error
  if (usuario !== id) return
  // Desde aquí hasta guardar no hay esperas: ningún cambio del usuario puede colarse en medio.
  const ahora = Date.now()
  const remota = Date.parse(data?.updated_at ?? '') || 0
  const local = Date.parse(leerMarca() ?? '') || 0
  if (data && remota > local) {
    aplicarPreferencias({ nombre: data.display_name, meta: data.daily_goal_min, registroAutomatico: data.auto_track })
    const tema = buscarTema(data.theme)
    if (tema) cambiarTema(tema, false)
    guardarMarca(data.updated_at)
  }

  const cuenta = leerCuenta()
  const datos = obtenerEstado().datos
  // Los días inventados con el panel de desarrollo se quedan en este dispositivo.
  const pruebas = __PANEL__ ? datos.sesiones.filter((s) => s.id.startsWith(DE_PRUEBA)) : []
  const actual: Progreso = pruebas.length ? { ...datos, sesiones: datos.sesiones.filter((s) => !pruebas.includes(s)) } : datos
  const nube = leerProgreso(data?.progress)
  const progreso = fusionar(cuenta && cuenta.id !== id ? posteriorA(actual, cuenta.fecha) : actual, nube)
  if (!mismoProgreso(progreso, actual)) aplicarProgreso({ ...progreso, sesiones: [...progreso.sesiones, ...pruebas] })

  const cambios: Record<string, unknown> = {}
  if (!data || local > remota) {
    const { nombre, meta, registroAutomatico } = obtenerEstado().datos
    const fecha = leerMarca() ?? new Date(ahora).toISOString()
    guardarMarca(fecha)
    Object.assign(cambios, {
      display_name: nombre,
      daily_goal_min: meta,
      theme: temaActual(),
      auto_track: registroAutomatico,
      updated_at: fecha,
    })
  }
  if (!nube || !mismoProgreso(progreso, nube)) {
    const { sesiones, rutina, rutinaActualizada, borradas, intentos } = progreso
    cambios.progress = { sesiones, rutina, rutinaActualizada, borradas, intentos }
  }
  if (Object.keys(cambios).length) {
    const { error } = await perfiles.upsert({ id, ...cambios }).abortSignal(AbortSignal.timeout(LIMITE))
    if (error) throw error
  }
  if (usuario === id) guardarCuenta(id, ahora)
}

/** De una en una: si dos se cruzaran, la más antigua podría guardarse la última. */
function sincronizar() {
  clearTimeout(temporizador)
  if (!usuario) return
  const mio = ++turno
  publicar('sincronizando')
  cola = cola.then(async () => {
    if (mio !== turno || !usuario) return // ya hay otra más reciente en espera
    let etiqueta: EstadoNube['etiqueta'] = 'sincronizado'
    try {
      await conciliar(usuario)
      ultima = Date.now()
    } catch (e) {
      anotarFallo(e, 'cloud')
      etiqueta = 'local' // se reintenta con el próximo cambio, al recuperar la conexión o al volver
    }
    if (mio === turno) publicar(etiqueta)
  })
}

/** Con la ventana de cuentas de Android si está configurada; si no, o si falla, por el navegador. Devuelve false si se cancela. */
export async function entrarConGoogle() {
  const { auth } = await conectar()
  if (nativa && googleNativo) {
    const { pedirCuentaGoogle } = await import('./googleNativo')
    const acceso = await pedirCuentaGoogle().catch((e) => anotarFallo(e, 'cloud'))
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
  // Sin conexión Supabase también cierra la sesión aquí, aunque devuelva el error de red.
  if (error && haySesion()) throw error
  if (aSalvo) guardarMarca(null)
}

/** Borra la cuenta y su copia en la nube. Si falla, lanza el error y la sesión sigue como estaba. */
export async function eliminarCuenta() {
  const supabase = await conectar()
  const { error } = await supabase.rpc('delete_my_account').abortSignal(AbortSignal.timeout(LIMITE))
  if (error) throw error
  usuario = null // nada más se sube
  turno++
  clearTimeout(temporizador)
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {}) // la cuenta ya no existe: da igual lo que responda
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
        if (id) sincronizar()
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

window.addEventListener('online', sincronizar)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || estado.etiqueta === 'sincronizando') return
  if (estado.etiqueta === 'local' || Date.now() - ultima > REPASO) sincronizar()
})

alCambiar(() => {
  if (!usuario) return
  turno++
  publicar('sincronizando')
  clearTimeout(temporizador)
  temporizador = window.setTimeout(sincronizar, ESPERA)
})
