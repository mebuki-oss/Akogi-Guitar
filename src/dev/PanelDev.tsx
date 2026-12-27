/** Panel de desarrollo: solo en español y solo en las versiones de prueba. Se quita borrando esta carpeta y lo que use __PANEL__. */
import { useCallback, useEffect, useState } from 'react'
import { Boton } from '../componentes/Boton'
import { Interruptor } from '../componentes/practica/Interruptor'
import { esDePrueba, esPrecioDePrueba, simularCompra, simularPrecio, useCompra } from '../lib/compras'
import { avisosDisponibles, canalDe, cargarAvisos, contenido, crearCanales, estadoAndroid, mensajesAnimo, TIPOS, type Tipo } from '../lib/avisos'
import { permitirInvitacion } from '../lib/invitacion'
import { calcularRacha, claveFecha, minutosDelDia, type DatosPractica } from '../lib/practiceStore'
import { contarPruebas, llenarMapa, practicarHoy, quitarPruebas, restarRacha, sumarRacha, ultimaDeRacha } from './pruebas'

const ID = 9990 // los avisos reales usan números menores de 50
const NOMBRES: Record<Tipo, string> = { recordatorio: 'Recordatorio', animo: 'Ánimo', racha: 'Racha', resumen: 'Resumen' }
const GRUPOS: Record<number, string> = { 5: 'exenta', 10: 'activa', 20: 'uso frecuente', 30: 'uso habitual', 40: 'uso raro', 45: 'restringida' }
const siNo = (v: boolean) => (v ? 'sí' : 'NO')

async function diagnosticar() {
  const { LocalNotifications: l } = await cargarAvisos()
  const [{ display }, { exact_alarm }, android, { channels }, { notifications }] = await Promise.all([
    l.checkPermissions(), l.checkExactNotificationSetting(), estadoAndroid(), l.listChannels(), l.getPending(),
  ])
  const canal = (tipo: Tipo) => channels.find((c) => c.id === canalDe(tipo))?.importance ?? 'sin crear'
  const cuando = ({ at, on }: { at?: Date; on?: { weekday?: number; hour?: number; minute?: number } } = {}) =>
    at ? new Date(at).toLocaleString('es') : on ? `día ${on.weekday}, ${on.hour}:${String(on.minute).padStart(2, '0')}` : 'ya'
  const futuras = notifications.filter((n) => !n.schedule?.at || new Date(n.schedule.at).getTime() > Date.now())
  return [
    android.telefono,
    `Permiso de notificaciones: ${siNo(display === 'granted')}`,
    `Hora exacta: ${siNo(exact_alarm === 'granted')}`,
    `Batería sin restricciones: ${siNo(android.bateriaLibre)}`,
    `Segundo plano permitido: ${siNo(!android.restringida)}`,
    `Grupo de uso: ${GRUPOS[android.grupo] ?? android.grupo}`,
    `Canales (0 = apagado): ${TIPOS.map((tipo) => `${NOMBRES[tipo]} ${canal(tipo)}`).join(', ')}`,
    `Programadas: ${futuras.length}`,
    ...futuras.map((n) => `  ${n.id} → ${cuando(n.schedule)} · ${n.title}`),
  ].join('\n')
}

/** Con segundos pasa por las alarmas de Android, como los avisos reales; sin ellos sale al momento. */
async function probar(tipo: Tipo, segundos: number, aviso = contenido(tipo)) {
  const { LocalNotifications: l } = await cargarAvisos()
  if ((await l.requestPermissions()).display !== 'granted') return 'Android no da permiso para mostrar notificaciones.'
  await crearCanales()
  const exacta = (await l.checkExactNotificationSetting()).exact_alarm === 'granted'
  await l.schedule({
    notifications: [{
      ...aviso,
      id: ID + TIPOS.indexOf(tipo),
      isExactNotification: exacta && tipo !== 'resumen',
      ...(segundos && { schedule: { at: new Date(Date.now() + segundos * 1000), allowWhileIdle: true } }),
    }],
  })
  return segundos ? `${NOMBRES[tipo]}: bloquea la pantalla, llegará en ${segundos} segundos.` : `${NOMBRES[tipo]}: enviada ahora.`
}

const CORTO = '!px-2 text-sm'

export default function PanelDev({ datos }: { datos: DatosPractica }) {
  const [aviso, setAviso] = useState('')
  const [informe, setInforme] = useState('')
  const [n, setN] = useState(0)
  const [permitida, setPermitida] = useState(false)
  useCompra()
  const mensajes = mensajesAnimo()
  const mensaje = mensajes[n]
  const pasar = (salto: number) => setN((n + salto + mensajes.length) % mensajes.length)
  const hoy = claveFecha()
  const pruebas = contarPruebas(datos.sesiones)

  const revisar = useCallback(() => {
    if (avisosDisponibles) diagnosticar().then(setInforme, (e) => setInforme(String(e)))
  }, [])
  useEffect(() => {
    revisar()
    document.addEventListener('visibilitychange', revisar)
    return () => document.removeEventListener('visibilitychange', revisar)
  }, [revisar])

  const enviar = (tipo: Tipo, segundos: number, aviso?: typeof mensaje) =>
    void probar(tipo, segundos, aviso).catch((e) => `Error: ${e?.message ?? e}`).then((texto) => { setAviso(texto); revisar() })
  const copiar = () => navigator.clipboard.writeText(informe).then(() => setAviso('Diagnóstico copiado.'), () => setAviso('No se pudo copiar: mantén pulsado el texto.'))

  return (
    <>
      <p className="text-sm text-polvo">Solo en la versión de prueba. Los días añadidos aquí no se copian a tu cuenta.</p>

      <div className="flex flex-col gap-2">
        <p>
          Racha: <strong className="tabular-nums">{calcularRacha(datos.sesiones, hoy)}</strong> · hoy{' '}
          <span className="tabular-nums">{Math.round(minutosDelDia(datos.sesiones.filter((s) => s.fecha === hoy)))}</span> min · {pruebas} días de prueba
        </p>
        <div className="grid grid-cols-4 gap-2">
          <Boton className={CORTO} disabled={!ultimaDeRacha(datos.sesiones)} onClick={restarRacha}>−1 día</Boton>
          <Boton className={CORTO} onClick={() => sumarRacha(1)}>+1 día</Boton>
          <Boton className={CORTO} onClick={() => sumarRacha(7)}>+7</Boton>
          <Boton className={CORTO} onClick={() => sumarRacha(30)}>+30</Boton>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Boton className={CORTO} onClick={() => practicarHoy(5)}>+5 min hoy</Boton>
          <Boton className={CORTO} onClick={llenarMapa}>Llenar el mapa</Boton>
        </div>
        <Boton className={CORTO} disabled={!pruebas} onClick={quitarPruebas}>Quitar los días de prueba</Boton>
      </div>

      <Interruptor
        etiqueta="Akogi PRO"
        detalle="Lo desbloquea sin pagar, para probarlo. Apagado, se ve como sin comprar."
        activo={esDePrueba()}
        alCambiar={simularCompra}
      />
      <Interruptor
        etiqueta="Precio de ejemplo"
        detalle="Enseña el botón de pago sin Google Play. Al comprar, se desbloquea de prueba y no se cobra nada."
        activo={esPrecioDePrueba()}
        alCambiar={simularPrecio}
      />
      <div className="flex flex-col gap-2">
        <Boton className={CORTO} onClick={() => { permitirInvitacion(); setPermitida(true) }}>Permitir ya una invitación a PRO</Boton>
        <p role="status" className="text-sm text-polvo">
          {permitida ? 'Hecho. Afina las seis cuerdas, o cierra Akogi del todo y vuelve a abrirlo.' : 'Solo salen si hay precio y no está comprado: enciende el de ejemplo y apaga Akogi PRO.'}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p>Mensajes de ánimo · <span className="tabular-nums">{n + 1} de {mensajes.length}</span></p>
        <div className="min-h-24 rounded-xl border border-costura p-3">
          <p className="font-semibold">{mensaje.title}</p>
          <p className="text-sm text-polvo">{mensaje.body}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Boton className={CORTO} onClick={() => pasar(-1)}>Anterior</Boton>
          <Boton className={CORTO} onClick={() => pasar(1)}>Siguiente</Boton>
          {avisosDisponibles && <Boton className={CORTO} onClick={() => enviar('animo', 0, mensaje)}>Enviar ahora</Boton>}
          {avisosDisponibles && <Boton className={CORTO} onClick={() => enviar('animo', 10, mensaje)}>Enviar en 10 s</Boton>}
        </div>
      </div>

      {avisosDisponibles ? (
        <div className="flex flex-col gap-2">
          <p>Notificaciones de hoy</p>
          {TIPOS.map((tipo) => (
            <div key={tipo} className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
              <span className="text-polvo">{NOMBRES[tipo]}</span>
              <Boton className={CORTO} onClick={() => enviar(tipo, 0)}>Ahora</Boton>
              <Boton className={CORTO} onClick={() => enviar(tipo, 10)}>En 10 s</Boton>
            </div>
          ))}
          <p role="status" className="text-sm text-laton empty:hidden">{aviso}</p>
          <p className="text-sm text-polvo">Si «Ahora» llega y «En 10 s» no, el teléfono está frenando a Akogi: revisa la batería.</p>
          <pre className="overflow-x-auto rounded-xl border border-costura p-3 text-xs whitespace-pre-wrap select-text">{informe}</pre>
          <div className="grid grid-cols-2 gap-2">
            <Boton className={CORTO} onClick={revisar}>Actualizar</Boton>
            <Boton className={CORTO} onClick={() => void copiar()}>Copiar diagnóstico</Boton>
          </div>
        </div>
      ) : (
        <p className="text-sm text-polvo">Las notificaciones se prueban en la aplicación de Android.</p>
      )}
    </>
  )
}
