// Cómo se ve la tabla como hoja de cálculo dentro de un editor (2026-11-12): el título y la fuente del cuadro como saldrán
// en el PDF, subtotales y total, el número de orden, la alineación de la celda, el sitio de las manijas, lo que es solo de
// pantalla (filtro, repetidos, la marca «fx»), los fondos y los estilos. Se esparce en el `sx` del área del editor.
// `estiloTablaBase` son las líneas y el encabezado para un editor que no las tenga ya (los cuadernos de Yachay).
import { PALETA } from '../index.tsx'

export const estiloTabla = {
  // Título y fuente del cuadro, como saldrán en el PDF (encima y debajo).
  '& .ProseMirror table[data-titulo]::before': {
    content: '"CUADRO — " attr(data-titulo)', display: 'table-caption', captionSide: 'top', textAlign: 'center',
    fontStyle: 'italic', fontSize: '0.9em', color: 'primary.main', pb: 0.5,
  },
  // La tabla como hoja de cálculo (2026-11-12): subtotales y total en negrita sobre un fondo tenue (el total, con una
  // línea arriba, como en el PDF), y el número de orden en gris: lo escribe la hoja, no la persona.
  // La alineación de la celda manda sobre la del párrafo (justificado por omisión en el documento).
  '& .ProseMirror td[style*="text-align: center"] p, & .ProseMirror th[style*="text-align: center"] p': { textAlign: 'center' },
  '& .ProseMirror td[style*="text-align: right"] p, & .ProseMirror th[style*="text-align: right"] p': { textAlign: 'right' },
  // Manipulación directa (ManijasTabla): sitio para las letras y los números alrededor de la tabla activa.
  // Una tabla ancha se desplaza dentro de su caja, no la página entera (el celular a 375 px; 2026-11-12).
  '& .ProseMirror .tableWrapper': { overflowX: 'auto', maxWidth: '100%', position: 'relative' },
  '& .ProseMirror .tableWrapper.tabla-activa': { pl: '26px', pt: '24px', pb: '24px', pr: '26px' },
  // Solo en pantalla: el filtro esconde filas y los repetidos se marcan.
  '& .ProseMirror tr.fila-oculta': { display: 'none' },
  '& .ProseMirror td.celda-repetida, & .ProseMirror th.celda-repetida': { boxShadow: 'inset 0 0 0 2px #e0a800', bgcolor: '#fff7d6' },
  // Una celda con fórmula: el resultado, con una marca tenue en la esquina.
  '& .ProseMirror td[data-formula], & .ProseMirror th[data-formula]': { position: 'relative' },
  '& .ProseMirror td[data-formula]::after': { content: '"fx"', position: 'absolute', top: 1, left: 2, fontSize: 8, fontStyle: 'italic', color: 'text.disabled', pointerEvents: 'none' },
  // El fondo de celda (sale al PDF, tenue) y los estilos de la tabla.
  '& .ProseMirror [data-fondo="gris"]': { bgcolor: '#e6e6e6' },
  '& .ProseMirror [data-fondo="amarillo"]': { bgcolor: '#fff3bf' },
  '& .ProseMirror [data-fondo="verde"]': { bgcolor: '#d3f0d8' },
  '& .ProseMirror [data-fondo="rojo"]': { bgcolor: '#fbd5d5' },
  '& .ProseMirror [data-fondo="azul"]': { bgcolor: '#d6e6fa' },
  '& .ProseMirror table[data-estilo="cebra"] tr:nth-of-type(even) > td:not([data-fondo]), & .ProseMirror table[data-estilo="completo"] tr:nth-of-type(even) > td:not([data-fondo])': { bgcolor: 'rgba(127,127,127,0.07)' },
  // El encabezado con fondo, en el gris de superficie (2026-12-07: era un tinte vino de la identidad antigua; el PDF ya lo
  // ponía en gris).
  '& .ProseMirror table[data-estilo="realce"] th, & .ProseMirror table[data-estilo="completo"] th': { bgcolor: PALETA.superficieMedia },
  // «Como en Consolidados» (2026-12-07, Edison: las tablas ya tienen su diseño): la cabecera sobre el gris de superficie
  // con una línea más firme debajo, una línea fina entre filas, sin rayas verticales ni marco, y las cifras tabulares.
  '& .ProseMirror table[data-estilo="datos"]': { fontVariantNumeric: 'tabular-nums' },
  '& .ProseMirror table[data-estilo="datos"] td, & .ProseMirror table[data-estilo="datos"] th': {
    borderLeft: 'none', borderRight: 'none', borderTop: 'none', borderBottom: '1px solid', borderBottomColor: PALETA.borde,
  },
  '& .ProseMirror table[data-estilo="datos"] th': { bgcolor: PALETA.superficieMedia, borderBottomColor: PALETA.bordeFuerte, fontWeight: 600 },
  '& .ProseMirror table[data-vertical="centro"] td, & .ProseMirror table[data-vertical="centro"] th': { verticalAlign: 'middle' },
  '& .ProseMirror tr[data-tipo] > td, & .ProseMirror tr[data-tipo] > th': { fontWeight: 600, bgcolor: PALETA.superficieTenue },
  '& .ProseMirror tr[data-tipo="total"] > td': { borderTop: '2px solid', borderTopColor: 'text.secondary' },
  '& .ProseMirror table[data-numerar] tr > td:first-of-type': { color: 'text.secondary', width: '3.2em' },
  // La fuente entera, partida en líneas (una URL larga también: 2026-11-16, APA 7 completa, nunca recortada).
  '& .ProseMirror table[data-fuente]::after': {
    content: '"Fuente: " attr(data-fuente)', display: 'table-caption', captionSide: 'bottom', fontSize: '0.8em', color: 'text.secondary', pt: 0.5,
    whiteSpace: 'normal', overflowWrap: 'anywhere',
  },
  // Sin la forma APA 7 (TablaRotulada.ts, `data-fuente-apa`): el mismo pie y, tenue, que se revise. Solo en pantalla.
  '& .ProseMirror table[data-fuente-apa="no"]::after': {
    content: '"Fuente: " attr(data-fuente) "  · Revise: no parece APA 7 (Autor. (Año). Título.)"', color: 'warning.dark',
  },
} as const

export const estiloTablaBase = {
  '& .ProseMirror table': { borderCollapse: 'collapse', width: '100%', my: 1 },
  '& .ProseMirror td, & .ProseMirror th': { border: '1px solid', borderColor: 'divider', p: '4px 8px', verticalAlign: 'top', minWidth: '3em', '& p': { my: 0 } },
  '& .ProseMirror th': { bgcolor: PALETA.superficieMedia, fontWeight: 600, textAlign: 'left' },
  '& .ProseMirror .selectedCell': { bgcolor: 'action.selected' },
} as const
