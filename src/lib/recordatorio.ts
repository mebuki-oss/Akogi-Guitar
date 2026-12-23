/** Recordatorio diario de práctica. En la web solo se guarda la preferencia. */
import { Capacitor } from '@capacitor/core'
import { useSyncExternalStore } from 'react'
import { suscribirIdioma, textosActuales } from '../i18n'
import { ajustesLocales, cambiarAjuste, suscribirAjustes } from './ajustesLocales'
import { aFecha, agruparPorDia, claveFecha, diaPracticado, obtenerEstado, sumarDias, suscribir } from './practiceStore'

export const recordatorioDisponible = Capacitor.isNativePlatform()

const CANAL = 'recordatorio'
/** Un aviso semanal por cada día: así se puede callar solo el de hoy sin perder los demás. */
const DIAS = [1, 2, 3, 4, 5, 6, 7]

let bloqueado = false
let anterior = ''
let cola = Promise.resolve()
const oyentes = new Set<() => void>()
const bloquear = (valor: boolean) => {
  if (valor === bloqueado) return
  bloqueado = valor
  oyentes.forEach((f) => f())
}
/** true si Android no deja mostrar avisos. */
export const useRecordatorioBloqueado = () =>
  useSyncExternalStore((f) => { oyentes.add(f); return () => void oyentes.delete(f) }, () => bloqueado)

const cargar = () => import('@capacitor/local-notifications')

async function programar() {
  const { recordatorio, horaRecordatorio } = ajustesLocales()
  const t = textosActuales()
  const hoy = claveFecha()
  const practicado = diaPracticado(agruparPorDia(obtenerEstado().datos.sesiones).get(hoy))
  const firma = JSON.stringify(recordatorio && [horaRecordatorio, hoy, practicado, t.recordatorio.titulo])
  if (firma === anterior) return

  const { LocalNotifications } = await cargar()
  if (!recordatorio) {
    await LocalNotifications.cancel({ notifications: DIAS.map((id) => ({ id })) })
    bloquear(false)
    anterior = firma
    return
  }
  const permitido = (await LocalNotifications.checkPermissions()).display === 'granted'
  bloquear(!permitido)
  if (!permitido) return

  await LocalNotifications.createChannel({ id: CANAL, name: t.ajustes.recordatorio, importance: 3 })
  const [hour, minute] = horaRecordatorio.split(':').map(Number)
  const enUnaSemana = aFecha(sumarDias(hoy, 7))
  enUnaSemana.setHours(hour, minute)
  await LocalNotifications.schedule({
    notifications: DIAS.map((weekday) => ({
      id: weekday,
      title: t.recordatorio.titulo,
      body: t.recordatorio.texto,
      channelId: CANAL,
      smallIcon: 'ic_recordatorio',
      iconColor: '#E2AA50',
      isExactNotification: false, // Android puede retrasarlo hasta una hora; la hora exacta exige otro permiso
      schedule:
        practicado && weekday === aFecha(hoy).getDay() + 1
          ? { at: enUnaSemana, allowWhileIdle: true } // hoy ya practicó: el de este día vuelve la semana que viene
          : { on: { weekday, hour, minute, second: 0 }, allowWhileIdle: true },
    })),
  })
  anterior = firma
}

const actualizar = () => {
  cola = cola.then(programar).catch(() => {}) // se reintenta con el próximo cambio o al volver
}

/** Al activarlo se pide el permiso; si se niega, la preferencia queda y se explica cómo permitirlo. */
export async function cambiarRecordatorio(activo: boolean) {
  if (activo && recordatorioDisponible)
    await cargar().then(({ LocalNotifications }) => LocalNotifications.requestPermissions()).catch(() => {})
  cambiarAjuste({ recordatorio: activo })
}

export function vigilarRecordatorio() {
  if (!recordatorioDisponible) return
  actualizar()
  suscribir(actualizar)
  suscribirAjustes(actualizar)
  suscribirIdioma(actualizar)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && actualizar())
}
