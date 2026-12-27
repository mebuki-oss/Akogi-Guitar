import { MotionConfig } from 'motion/react'
import { Component, useEffect, type ReactNode } from 'react'
import { useBotonAtras } from '../hooks/useBotonAtras'
import { useTranslation } from '../i18n'
import { quitarCarga } from '../lib/carga'
import { anotarFallo } from '../lib/diagnostics'
import { Boton } from './Boton'
import { Logo } from './practica/Mascota'
import { Reportar } from './practica/Reporte'

function Fallo() {
  const { t } = useTranslation()
  useBotonAtras(true, () => {})
  useEffect(quitarCarga, []) // si se rompió al arrancar, la pantalla de carga sigue puesta
  return (
    <MotionConfig reducedMotion="user">
      <main role="alert" className="mx-auto flex min-h-screen max-w-[480px] flex-col items-center justify-center gap-6 px-5 py-8 text-center">
        <Logo className="h-16 w-auto" />
        <div>
          <h1 className="font-partitura text-3xl font-semibold">{t.reporte.fallo.titulo}</h1>
          <p className="mt-3 text-pretty text-polvo">{t.reporte.fallo.texto}</p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <Boton variante="principal" onClick={() => location.reload()}>{t.reporte.fallo.reabrir}</Boton>
          <Reportar />
        </div>
      </main>
    </MotionConfig>
  )
}

/** Si la interfaz se rompe, en vez de una pantalla vacía se puede volver a abrir o contar qué pasó. */
export class LimiteError extends Component<{ children: ReactNode }, { roto: boolean }> {
  state = { roto: false }
  static getDerivedStateFromError() {
    return { roto: true }
  }
  componentDidCatch(error: unknown) {
    anotarFallo(error)
  }
  render() {
    return this.state.roto ? <Fallo /> : this.props.children
  }
}
