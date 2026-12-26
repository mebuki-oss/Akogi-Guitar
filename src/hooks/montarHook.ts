import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { onTestFinished } from 'vitest'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

/** Solo para las pruebas: usa un hook en un componente vacío, que se desmonta al acabar. `actual()` es lo último que devolvió. */
export function montarHook<T>(usar: () => T) {
  const raiz = createRoot(document.createElement('div'))
  let valor: T
  const Vacio = () => {
    valor = usar()
    return null
  }
  const desmontar = () => act(() => raiz.unmount())
  onTestFinished(desmontar)
  act(() => raiz.render(createElement(Vacio)))
  return { actual: () => valor, desmontar }
}
