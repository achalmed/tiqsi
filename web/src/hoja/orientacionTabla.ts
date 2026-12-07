// orientacionTabla — la orientación de la página de un cuadro (2026-12-02, Edison: «debo tener en el editor opción de
// poder cambiar a horizontal o vertical una tabla, y debe ser automático también dependiendo de la información que
// contenga»). Tres estados en el atributo `orientacion` de la tabla: '' (automático), 'horizontal' y 'vertical'.
//
// La decisión automática es GEMELA de la del PDF (`_pide_apaisado` y `_pisos` de qillqasqa/latex/serializador.py): la
// misma fórmula, para que el menú pueda decir qué va a decidir el generador. Si allá cambia la fórmula, cambia aquí.
import type { Node as NodoPM } from '@tiptap/pm/model'

export type Orientacion = '' | 'horizontal' | 'vertical'

/** El largo de una palabra en «letras»: las cifras y sus signos son más angostos que una letra. */
function largoPalabra(w: string): number {
  let n = 0
  for (const ch of w) n += '0123456789.,/-'.includes(ch) ? 0.85 : 1
  return n
}

/** El ancho MÍNIMO de una columna, en fracción del ancho del texto: aquel con que su palabra más larga no se parte. */
function piso(palabra: number): number {
  return Math.min(0.3, palabra * 0.012 + 0.035)
}

/** Cuánto ancho pide el contenido del cuadro como mínimo, en veces el ancho del texto de una página vertical. */
export function anchoQuePide(tabla: NodoPM): number {
  const palabra: number[] = []
  tabla.forEach((fila) => {
    let j = 0
    fila.forEach((celda) => {
      const span = Number(celda.attrs.colspan) || 1
      if (span === 1) {
        for (const w of (celda.textContent || '').split(/\s+/)) {
          palabra[j] = Math.max(palabra[j] ?? 0, largoPalabra(w))
        }
      }
      j += span
    })
  })
  return palabra.reduce((a, w) => a + piso(w ?? 0), 0)
}

/** ¿El cuadro necesita una página horizontal? Sí cuando lo que pide como mínimo no cabe de pie. */
export function pideApaisado(tabla: NodoPM): boolean {
  const columnas = tabla.firstChild
    ? [...Array(tabla.firstChild.childCount).keys()].reduce((n, k) => n + (Number(tabla.firstChild!.child(k).attrs.colspan) || 1), 0)
    : 0
  return columnas >= 2 && anchoQuePide(tabla) > 1
}

/** La orientación de la tabla: la pedida a mano, o la automática. `horizontal` es el interruptor de antes. */
export function orientacionDe(tabla: NodoPM): Orientacion {
  const o = String(tabla.attrs.orientacion ?? '')
  if (o === 'horizontal' || o === 'vertical') return o
  return tabla.attrs.horizontal ? 'horizontal' : ''
}

/** Cómo va a salir en el PDF: lo pedido a mano, o lo que decide la medida del contenido. */
export function orientacionEfectiva(tabla: NodoPM): 'horizontal' | 'vertical' {
  const o = orientacionDe(tabla)
  return o || (pideApaisado(tabla) ? 'horizontal' : 'vertical')
}
