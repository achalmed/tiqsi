// SangriaParrafo — sangría por párrafo con la tecla Tab.
//
// Añade a cada párrafo dos atributos que el serializador del backend
// (app/latex/serializador.py, _con_sangria) traduce a LaTeX:
//   sangria     nivel 0..6 (pasos de 0.75 cm)
//   sangriaTipo 'completa' (todo el bloque) | 'primera' (solo la 1.ª
//               línea) | 'francesa' (colgante: 1.ª línea al margen)
//               | 'ambos' (cita: el bloque entra lo mismo por la izquierda y
//               por la derecha; 2026-11-16, el texto que se reproduce literal)
//
// Tab = adentrar un paso · Shift+Tab = sacar un paso. En una tabla, Tab conserva su comportamiento
// normal (moverse de celda). Dentro de una LISTA cambia de nivel (MarcaLista.ajustarNivelLista,
// 2026-11-28), que es lo mismo que hacen los botones «Adentrar / Sacar sangría» de la barra.
import { Extension } from '@tiptap/core'

export type SangriaTipo = 'completa' | 'primera' | 'francesa' | 'ambos'

/** Los tipos de sangría en el orden del menú «⋯», con su nombre: una sola lista para cada barra que los ofrece. */
export const TIPOS_SANGRIA: ReadonlyArray<readonly [SangriaTipo, string]> = [
  ['completa', 'Sangría de bloque (todo el párrafo)'],
  ['ambos', 'Sangría a ambos lados (cita)'],
  ['primera', 'Sangría de primera línea'],
  ['francesa', 'Sangría francesa (colgante)'],
]

const PASO_CM = 0.75
const MAX_NIVEL = 6

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    sangriaParrafo: {
      /** Cambia el nivel de sangría del párrafo actual en ±1. */
      ajustarSangria: (delta: 1 | -1) => ReturnType
      /** Fija el TIPO de sangría del párrafo actual. */
      fijarTipoSangria: (tipo: SangriaTipo) => ReturnType
    }
  }
}

export const SangriaParrafo = Extension.create({
  name: 'sangriaParrafo',

  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          sangria: {
            default: 0,
            parseHTML: (el) => Number(el.getAttribute('data-sangria') ?? 0) || 0,
            renderHTML: (attrs) => {
              const nivel = Number(attrs.sangria) || 0
              if (nivel <= 0) return {}
              const cm = nivel * PASO_CM
              const tipo = (attrs.sangriaTipo as SangriaTipo) || 'completa'
              // Vista en el editor equivalente a lo que hará LaTeX.
              const estilo =
                tipo === 'primera'
                  ? `text-indent:${cm}cm`
                  : tipo === 'francesa'
                    ? `padding-left:${cm}cm;text-indent:-${cm}cm`
                    : tipo === 'ambos'
                      ? `padding-left:${cm}cm;padding-right:${cm}cm`
                      : `padding-left:${cm}cm`
              return { 'data-sangria': String(nivel), style: estilo }
            },
          },
          sangriaTipo: {
            default: 'completa',
            parseHTML: (el) => el.getAttribute('data-sangria-tipo') ?? 'completa',
            renderHTML: (attrs) =>
              attrs.sangriaTipo && attrs.sangriaTipo !== 'completa'
                ? { 'data-sangria-tipo': attrs.sangriaTipo }
                : {},
          },
        },
      },
    ]
  },

  addCommands() {
    return {
      ajustarSangria:
        (delta) =>
        ({ editor, commands }) => {
          // En tablas, Tab tiene su propio significado (moverse de celda).
          if (editor.isActive('table')) return false
          // Dentro de una lista, adentrar y sacar cambian de NIVEL, no la sangría del párrafo
          // (Edison 2026-11-28). Lo hace MarcaLista, que además le pone su marca al nivel nuevo;
          // si no está montada, Tab sigue cayendo al atajo de listas de siempre.
          if (editor.isActive('listItem')) {
            const nivel = (commands as { ajustarNivelLista?: (d: 1 | -1) => boolean }).ajustarNivelLista
            return nivel ? nivel(delta) : false
          }
          if (!editor.isActive('paragraph')) return false
          const actual = Number(editor.getAttributes('paragraph').sangria) || 0
          const nivel = Math.max(0, Math.min(MAX_NIVEL, actual + delta))
          if (nivel === actual) return delta < 0 && actual === 0 ? false : true
          return commands.updateAttributes('paragraph', { sangria: nivel })
        },
      fijarTipoSangria:
        (tipo) =>
        ({ commands }) =>
          commands.updateAttributes('paragraph', { sangriaTipo: tipo }),
    }
  },

  addKeyboardShortcuts() {
    // El Tab NUNCA se le escapa al editor, salvo en una tabla (donde mueve de celda). Si el atajo
    // devuelve `false`, ProseMirror deja pasar el evento y el navegador manda el foco al siguiente
    // control de la página: el redactor se encuentra de golpe fuera del documento (Edison,
    // 2026-11-28: «cuando hago tab me trae aquí»). Que el comando no haya podido hacer nada —el
    // primer elemento de una lista no tiene hermano bajo el que colgarse— no es motivo para soltar
    // la tecla; la respuesta correcta es no hacer nada y quedarse donde se estaba.
    const tomar = (delta: 1 | -1) => () => {
      if (this.editor.isActive('table')) return false
      this.editor.commands.ajustarSangria(delta)
      return true
    }
    return { Tab: tomar(1), 'Shift-Tab': tomar(-1) }
  },
})
