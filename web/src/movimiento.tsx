/**
 * EL MOVIMIENTO COMÚN (2026-12-13, Edison, con paneles de ejemplo a la vista: «quiero tomar las animaciones también… que sea
 * sutil y elegante», en neutros). Tres piezas que cualquier pantalla de cualquier módulo usa igual, para que todo Qillqa se
 * mueva de una sola manera:
 *
 *   · `entrada(orden)`: lo que llega a la pantalla sube 8 px y aparece en menos de medio segundo; con `orden`, una cosa tras
 *     otra (una rejilla de tarjetas, las filas de un resumen). Va en el `sx` del elemento.
 *   · `levantar`: una tarjeta en la que se puede hacer clic se levanta 2 px al pasar el cursor. Va en el `sx`.
 *   · `<Cuenta n={…} />`: una cifra que sube (o baja) hasta su valor cuando cambia: se ve que el dato acaba de moverse.
 *   · `imagenInclinada(ev)`: en el `onDragStart` de una tarjeta de un tablero, lo que sigue al cursor es una copia de la
 *     tarjeta un poco inclinada y con sombra (la tarjeta «se levanta» de su sitio).
 *
 * Reglas: nada dura más de 400 ms, nada rebota, nada se mueve en bucle; quien pide «reducir movimiento» al sistema no ve
 * ninguna. El color no entra aquí: el movimiento confirma, no decora.
 *
 * Sin dependencias nuevas: los fotogramas van dentro del propio `sx` (el servidor de desarrollo del anfitrión no
 * preempaqueta lo que importa Tiqsi web; ver `estilo.tsx`).
 */
import { useEffect, useRef, useState, type DragEvent } from 'react'

/** La curva de todo lo que entra: arranca rápido y se posa despacio. */
export const CURVA = 'cubic-bezier(.2, .7, .2, 1)'
/** Lo que dura cada cosa, en milisegundos. */
export const DURA = { toque: 120, paso: 180, entrada: 360, cuenta: 600 } as const

const QUIETO = '@media (prefers-reduced-motion: reduce)'

export const sinMovimiento = (): boolean =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** Lo que llega sube y aparece; `orden` lo escalona (0 = el primero; desde el noveno entran juntos). */
export function entrada(orden = 0) {
  return {
    // Solo el fotograma de partida y `backwards`: al terminar, el elemento vuelve a sus propios estilos. Con un fotograma
    // final y `both`, la animación ya acabada seguía mandando sobre `transform` y `levantar` no levantaba nada.
    '@keyframes tiqsi-entra': { from: { opacity: 0, transform: 'translateY(8px)' } },
    animation: `tiqsi-entra ${DURA.entrada}ms ${CURVA} backwards`,
    animationDelay: `${Math.min(Math.max(orden, 0), 9) * 32}ms`,
    [QUIETO]: { animation: 'none' },
  } as const
}

/** Una tarjeta que responde antes del clic: se levanta al pasar el cursor. La sombra y el borde los pone quien la usa. */
export const levantar = {
  transition: `transform ${DURA.paso}ms, box-shadow ${DURA.paso}ms, border-color ${DURA.paso}ms`,
  '&:hover': { transform: 'translateY(-2px)' },
  '&:active': { transform: 'none' },
  [QUIETO]: { transition: 'none', '&:hover': { transform: 'none' } },
} as const

/** Una cifra que llega contando: desde 0 la primera vez y desde el valor anterior cuando cambia. */
export function Cuenta({ n, formato }: { n: number; formato?: (v: number) => string }) {
  const [v, setV] = useState(() => (sinMovimiento() ? n : 0))
  const desde = useRef(v)
  useEffect(() => {
    if (sinMovimiento()) { desde.current = n; setV(n); return }
    const a = desde.current
    if (a === n) return
    const inicio = performance.now()
    let cuadro = 0
    const paso = (t: number) => {
      // La marca del cuadro puede ser anterior al inicio (el cuadro empezó antes de que corriera este efecto): sin el
      // tope de abajo, el avance sale negativo y la cifra muestra un número negativo por un instante.
      const p = Math.min(1, Math.max(0, (t - inicio) / DURA.cuenta))
      const ahora = Math.round(a + (n - a) * (1 - Math.pow(1 - p, 3)))
      desde.current = ahora
      setV(ahora)
      if (p < 1) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [n])
  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formato ? formato(v) : v.toLocaleString('es-PE')}</span>
}

/** Lo que sigue al cursor al arrastrar una tarjeta: una copia suya, un poco inclinada (el navegador la fotografía al
 *  empezar). Va en `onDragStart`; quien pide «reducir movimiento» arrastra la imagen de siempre. */
export function imagenInclinada(ev: DragEvent<HTMLElement>): void {
  if (sinMovimiento()) return
  const el = ev.currentTarget
  const caja = el.getBoundingClientRect()
  const marco = document.createElement('div')
  // Fuera de la vista y con aire alrededor: la inclinación no se recorta.
  marco.style.cssText = `position:fixed;top:-2000px;left:-2000px;padding:16px;width:${caja.width + 32}px;pointer-events:none;`
  const copia = el.cloneNode(true) as HTMLElement
  copia.style.transform = 'rotate(2.5deg)'
  copia.style.boxShadow = '0 12px 28px rgba(0,0,0,.22)'
  copia.style.opacity = '1'
  copia.style.animation = 'none'
  marco.appendChild(copia)
  document.body.appendChild(marco)
  ev.dataTransfer.setDragImage(marco, ev.clientX - caja.left + 16, ev.clientY - caja.top + 16)
  setTimeout(() => marco.remove(), 0)
}
