/**
 * Lo puro de los rótulos de los gráficos (2026-11-16, Edison: «hay letras ocultas»): un nombre largo se parte en líneas
 * por palabras en vez de cortarse con «…», y la marca que lleva una imagen exportada. Pruebas: web/pruebas/rotulos.test.ts.
 */

/** El texto en líneas de hasta `maxCar` caracteres, partiendo por palabras; si pasa de `maxLineas`, la última termina en
 *  «…» (el nombre entero sigue en el `<title>` del gráfico). Una palabra más larga que la línea va sola, entera. */
export function partirEtiqueta(texto: string, maxCar = 30, maxLineas = 3): string[] {
  const palabras = (texto || '').split(/\s+/).filter(Boolean)
  const lineas: string[] = []
  let actual = ''
  for (const p of palabras) {
    if (!actual) actual = p
    else if (actual.length + 1 + p.length <= maxCar) actual += ` ${p}`
    else { lineas.push(actual); actual = p }
  }
  if (actual) lineas.push(actual)
  if (lineas.length <= maxLineas) return lineas.length ? lineas : ['']
  const visibles = lineas.slice(0, maxLineas)
  visibles[maxLineas - 1] = `${visibles[maxLineas - 1].replace(/[,;:.]$/, '')}…`
  return visibles
}

/** La marca de una imagen que genera el sistema (decisiones de Qillqa, 2026-11-16: «nuestra marca… sutil y elegante»). */
export function marcaDeImagen(cuando: Date = new Date()): string {
  const d = String(cuando.getDate()).padStart(2, '0')
  const m = String(cuando.getMonth() + 1).padStart(2, '0')
  return `Qillqa · ${d}/${m}/${cuando.getFullYear()}`
}
