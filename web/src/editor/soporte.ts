// soporte — qué herramientas de la barra sabe guardar un editor (2026-11-15, el editor común).
//
// La barra de redacción (BarraFormato) es UNA para todos los editores de la plataforma, pero no todos guardan lo mismo:
// el cuerpo de un documento oficial lleva notas al pie, sangrías y control de cambios; la nota de un estudio se guarda
// como JSON y la lee un verificador; la parte de un informe se vuelve a escribir como LaTeX. Una herramienta que el
// esquema del editor no tiene escribiría algo que, al guardar, se perdería. Por eso, con `segunEsquema`, la barra pinta
// solo lo que el esquema de ESE editor expresa: el que lo monta decide qué guarda al elegir sus extensiones, y la barra le
// sigue. Puro (sin React): lo lee el editor ya creado.
import type { Editor } from '@tiptap/core'

export type Herramienta =
  | 'subrayado' | 'tachado' | 'resaltado' | 'enlace' | 'nota' | 'tabla' | 'vinetas' | 'numerada' | 'alfabetica'
  | 'sangria' | 'alineacion' | 'superindice' | 'subindice' | 'salto' | 'buscar' | 'sugerir' | 'titulo' | 'ordenarWord'

const MARCA: Partial<Record<Herramienta, string>> = {
  subrayado: 'underline', tachado: 'strike', resaltado: 'resaltado', enlace: 'link', superindice: 'superscript',
  subindice: 'subscript', sugerir: 'insercion',
}
const NODO: Partial<Record<Herramienta, string>> = {
  nota: 'footnote', tabla: 'table', vinetas: 'bulletList', numerada: 'orderedList', salto: 'saltoPagina', titulo: 'heading',
  // Ordenar lo pegado de Word convierte las «[1]» en notas al pie: sin notas no tiene qué hacer.
  ordenarWord: 'footnote',
}
const EXTENSION: Partial<Record<Herramienta, string>> = {
  sangria: 'sangriaParrafo', alineacion: 'textAlign', buscar: 'buscarReemplazar',
}

/** ¿El esquema de `editor` expresa la herramienta? La alfabética necesita además el atributo `type` de la lista. */
export function soporta(editor: Pick<Editor, 'schema' | 'extensionManager'>, h: Herramienta): boolean {
  const marca = MARCA[h]
  if (marca) return Boolean(editor.schema.marks[marca])
  const nodo = NODO[h]
  if (nodo) return Boolean(editor.schema.nodes[nodo])
  if (h === 'alfabetica') {
    const tipo = editor.schema.nodes.orderedList
    return Boolean(tipo && (tipo.spec.attrs ?? {}).type)
  }
  const ext = EXTENSION[h]
  return ext ? editor.extensionManager.extensions.some((e) => e.name === ext) : false
}

/** El filtro que usan la barra y el menú flotante: todo (como en Gestión documental) o según el esquema, menos lo que
 *  quien monta el editor pide ocultar. */
export function filtroHerramientas(editor: Pick<Editor, 'schema' | 'extensionManager'> | null, segunEsquema: boolean, ocultar: readonly Herramienta[] = []): (h: Herramienta) => boolean {
  return (h) => !ocultar.includes(h) && (!segunEsquema || (editor !== null && soporta(editor, h)))
}
