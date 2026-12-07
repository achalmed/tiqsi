/**
 * quitarFormato — «Quitar formato» de la barra, del menú del clic derecho y de la barrita flotante.
 */
import { getMarkRange, type Editor } from '@tiptap/core'

/**
 * Las marcas que SON formato y se quitan con «Quitar formato». Quedan fuera a propósito las del
 * trabajo de revisión —sugerencias de cambio y comentarios anclados—: esas no se borran con un
 * botón, se aceptan o se rechazan en su panel, y borrarlas dejaría el documento mintiendo.
 */
const MARCAS_FORMATO = ['bold', 'italic', 'underline', 'strike', 'code', 'link', 'colorTexto', 'resaltado', 'superscript', 'subscript'] as const
const NOMBRE_MARCA: Record<string, string> = {
  bold: 'negrita', italic: 'cursiva', underline: 'subrayado', strike: 'tachado', code: 'código',
  link: 'enlace', colorTexto: 'color', resaltado: 'resaltado', superscript: 'superíndice', subscript: 'subíndice',
}

/**
 * Quita el formato de la selección y DICE qué quitó (Edison 2026-11-28: «a veces se pega con enlaces
 * en color y no se deja quitar el formato»). Dos arreglos sobre el `unsetAllMarks` de antes:
 *   · sin selección, se quita el tramo entero de cada marca del cursor (un enlace se iba a medias
 *     o no se iba, porque no había nada seleccionado);
 *   · no se tocan las sugerencias de cambio ni los comentarios (`unsetAllMarks` se los llevaba).
 * Devuelve la frase para el aviso, o '' si no había nada que quitar.
 */
export function quitarFormato(editor: Editor): string {
  const { state } = editor
  const { from, to, empty } = state.selection
  let desde = from
  let hasta = to
  if (empty) {
    const pos = state.doc.resolve(from)
    for (const nombre of MARCAS_FORMATO) {
      const tipo = state.schema.marks[nombre]
      if (!tipo || !editor.isActive(nombre)) continue
      const rango = getMarkRange(pos, tipo)
      if (rango) { desde = Math.min(desde, rango.from); hasta = Math.max(hasta, rango.to) }
    }
  }
  const presentes = MARCAS_FORMATO.filter((m) => state.schema.marks[m] && editor.isActive(m))
  if (!presentes.length) return ''
  if (desde === hasta) {
    // Nada seleccionado y la marca solo está «armada» para lo próximo que se escriba.
    let c = editor.chain().focus()
    for (const m of presentes) c = c.unsetMark(m)
    c.run()
  } else {
    let c = editor.chain().focus().setTextSelection({ from: desde, to: hasta })
    for (const m of presentes) c = c.unsetMark(m)
    c.setTextSelection({ from: desde, to: hasta }).run()
  }
  return presentes.map((m) => NOMBRE_MARCA[m] ?? m).join(', ')
}
