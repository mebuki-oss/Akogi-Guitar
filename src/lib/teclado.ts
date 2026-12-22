/** Marca <html data-teclado> mientras se navega con teclado, para mostrar el foco solo entonces. */
export function vigilarTeclado() {
  const raiz = document.documentElement
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' || e.key.startsWith('Arrow')) raiz.dataset.teclado = ''
  }, true)
  window.addEventListener('pointerdown', () => delete raiz.dataset.teclado, true)
}
