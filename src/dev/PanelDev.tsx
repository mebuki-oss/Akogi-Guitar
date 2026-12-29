/** Panel de desarrollo: solo en español y solo en las versiones de prueba. Se quita borrando esta carpeta y lo que use __PANEL__. */
import { useCallback, useEffect, useState } from 'react'
import { Boton } from '../componentes/Boton'
import { Interruptor } from '../componentes/practica/Interruptor'
import { esDePrueba, esPrecioDePrueba, simularCompra, simularPrecio, useCompra } from '../lib/compras'
import { avisosDisponibles, canalDe, cargarAvisos, contenido, crearCanales, estadoAndroid, todosLosMensajes } from '../lib/avisos'
import { permitirInvitacion } from '../lib/invitacion'
import { MENSAJES, TIPOS, type Mensaje, type Tipo } from '../lib/planAvisos'
import { calcularRacha, claveFecha, minutosDelDia, type DatosPractica } from '../lib/practiceStore'
import { contarPruebas, llenarMapa, practicarHoy, quitarPruebas, restarRacha, sumarRacha, ultimaDeRacha } from './pruebas'

const ID = 9990 // los avisos reales usan del 1001 al 4001
const NOMBRES: Record<Mensaje, string> = { recordatorio: 'Recordatorio', racha: 'Racha', vuelta: 'Vuelta', pausa: 'Pausa', resumen: 'Resumen' }
const GRUPOS: Record<number, string> = { 5: 'exenta', 10: 'activa', 20: 'uso frecuente', 30: 'uso habitual', 40: 'uso raro', 45: 'restringida' }
const siNo = (v: boolean) => (v ? 'sí' : 'NO')

async function diagnosticar() {
  const { LocalNotifications: l } = await cargarAvisos()
  const [{ display }, android, { channels }, { notifications }] = await Promise.all([l.checkPermissions(), estadoAndroid(), l.listChannels(), l.getPending()])
  const canal = (tipo: Tipo) => channels.find((c) => c.id === canalDe(tipo))?.importance ?? 'sin crear'
  const futuras = notifications
    .map((n) => ({ ...n, at: new Date(n.schedule?.at ?? 0) }))
    .filter((n) => n.at.getTime() > Date.now())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
  return [
    android.telefono,
    `Permiso de notificaciones: ${siNo(display === 'granted')}`,
    `Batería sin restricciones: ${siNo(android.bateriaLibre)}`,
    `Segundo plano permitido: ${siNo(!android.restringida)}`,
    `Grupo de uso: ${GRUPOS[android.grupo] ?? android.grupo}`,
    `Canales (0 = apagado): ${TIPOS.map((tipo) => `${NOMBRES[tipo]} ${canal(tipo)}`).join(', ')}`,
    `Programadas: ${futuras.length}`,
    ...futuras.map((n) => `  ${n.id} → ${n.at.toLocaleString('es')} · ${n.title}`),
  ].join('\n')
}

/** Con segundos pasa por las alarmas de Android, como los avisos reales; sin ellos sale al momento. */
async function probar(mensaje: Mensaje, n: number, segundos: number) {
  const { LocalNotifications: l } = await cargarAvisos()
  if ((await l.requestPermissions()).display !== 'granted') return 'Android no da permiso para mostrar notificaciones.'
  await crearCanales()
  await l.schedule({
    notifications: [{
      ...contenido(mensaje, n),
      id: ID + MENSAJES.indexOf(mensaje),
      ...(segundos && { schedule: { at: new Date(Date.now() + segundos * 1000), allowWhileIdle: true } }),
    }],
  })
  return segundos ? `${NOMBRES[mensaje]}: bloquea la pantalla, llegará en ${segundos} segundos o poco después.` : `${NOMBRES[mensaje]}: enviada ahora.`
}

const CORTO = '!px-2 text-sm'

export default function PanelDev({ datos }: { datos: DatosPractica }) {
  const [aviso, setAviso] = useState('')
  const [informe, setInforme] = useState('')
  const [n, setN] = useState(0)
  const [permitida, setPermitida] = useState(false)
  useCompra()
  const mensajes = todosLosMensajes()
  const elegido = mensajes[n]
  const { title, body } = contenido(elegido.mensaje, elegido.n)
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

  const enviar = (mensaje: Mensaje, segundos: number, n = 0) =>
    void probar(mensaje, n, segundos).catch((e) => `Error: ${e?.message ?? e}`).then((texto) => { setAviso(texto); revisar() })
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
        <p>Mensajes · {NOMBRES[elegido.mensaje]} · <span className="tabular-nums">{n + 1} de {mensajes.length}</span></p>
        <div className="min-h-24 rounded-xl border border-costura p-3">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-polvo">{body}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Boton className={CORTO} onClick={() => pasar(-1)}>Anterior</Boton>
          <Boton className={CORTO} onClick={() => pasar(1)}>Siguiente</Boton>
          {avisosDisponibles && <Boton className={CORTO} onClick={() => enviar(elegido.mensaje, 0, elegido.n)}>Enviar ahora</Boton>}
          {avisosDisponibles && <Boton className={CORTO} onClick={() => enviar(elegido.mensaje, 10, elegido.n)}>Enviar en 10 s</Boton>}
        </div>
      </div>

      {avisosDisponibles ? (
        <div className="flex flex-col gap-2">
          <p>Un ejemplo de cada una</p>
          {MENSAJES.map((tipo) => (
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
