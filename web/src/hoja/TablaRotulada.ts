// TablaRotulada — la tabla del editor con TÍTULO y FUENTE (2026-10-05: los
// cuadros del costo-beneficio y de la exposición de motivos llevan «CUADRO —
// N° n», su título y la fuente, como la fotografía). Los dos van en atributos
// de la tabla: el serializador los compone en el PDF y el editor los muestra
// encima y debajo (estiloContenido de BarraFormato), sin nodos nuevos.
//
// Imports con `.ts`: lo carga también el servidor de edición simultánea.
import { Table, TableView } from '@tiptap/extension-table'
import type { Node as NodoPM } from '@tiptap/pm/model'
import { pareceApa } from '../apa.ts'

// La vista de la tabla en el editor (2026-11-12). La de Tiptap solo redibuja las columnas al cambiar la tabla: un título,
// una fuente o «numerar» nuevos no llegaban a sus atributos `data-*` hasta recargar. Si cambia uno de ellos, se rehace.
// Y siempre a todo el ancho, aunque las columnas tengan su ancho pedido (colwidth): es una proporción, como en el PDF.
// `consolidado` y su versión (2026-11-12, componentes/TablaVinculada.tsx): el vínculo se ve al instante.
const ATRIBUTOS_VISIBLES = ['titulo', 'fuente', 'anchos', 'numerar', 'lineas', 'estilo', 'vertical', 'horizontal', 'orientacion', 'consolidado', 'consolidado_version']
class VistaTabla extends TableView {
  constructor(node: NodoPM, cellMinWidth: number, view?: unknown, HTMLAttributes?: Record<string, unknown>) {
    super(node, cellMinWidth, view as never, HTMLAttributes as never)
    this.aTodoElAncho()
  }
  private aTodoElAncho() {
    this.table.style.width = '100%'
    this.table.style.minWidth = ''
    // Con el ancho de TODAS las columnas pedido (arrastrando sus letras, o el diálogo de la columna), el editor los respeta
    // en proporción, como el PDF (2026-11-12; antes el navegador repartía según el texto y el proyecto salía estrecho).
    const anchos: number[] = []
    let todos = true
    this.node.firstChild?.forEach((c) => {
      const span = Number(c.attrs.colspan) || 1
      for (let k = 0; k < span; k++) {
        const w = Number((c.attrs.colwidth as number[] | null)?.[k])
        if (w > 0) anchos.push(w)
        else todos = false
      }
    })
    const cols = Array.from(this.colgroup.children) as HTMLElement[]
    const total = anchos.reduce((a, b) => a + b, 0)
    if (todos && total > 0 && cols.length === anchos.length) {
      this.table.style.tableLayout = 'fixed'
      // Un mínimo, para que en un editor estrecho se desplace dentro de su caja en vez de partir palabras y cifras; menor
      // que la página del modo Word (602 px, el ancho del texto del PDF): allí cabe entera.
      this.table.style.minWidth = '560px'
      // Las proporciones son las del PDF, cuya letra de tabla es más chica que la del texto: con la letra del texto, las
      // columnas angostas partían palabras («Alcame-nca»). Un poco menor, como se verá impresa.
      this.table.style.fontSize = '0.82em'
      cols.forEach((col, k) => { col.style.width = `${(anchos[k] / total) * 100}%`; col.style.minWidth = '' })
    } else {
      this.table.style.tableLayout = ''
      this.table.style.fontSize = ''
    }
  }
  update(node: NodoPM) {
    if (node.type !== this.node.type || ATRIBUTOS_VISIBLES.some((k) => node.attrs[k] !== this.node.attrs[k])) return false
    const ok = super.update(node)
    this.aTodoElAncho()
    return ok
  }
}

const texto = (nombre: string) => ({
  default: '',
  parseHTML: (el: HTMLElement) => el.getAttribute(`data-${nombre}`) ?? '',
  renderHTML: (attrs: Record<string, unknown>) => (attrs[nombre] ? { [`data-${nombre}`]: String(attrs[nombre]) } : {}),
})

// La fuente, con una marca de pantalla si no tiene la forma APA 7 (2026-11-16): `data-fuente-apa="no"` hace que el pie
// diga, tenue, que hay que revisarla (estiloTabla.ts). Vale igual para la escrita a mano, la que trae un Word
// (ordenarWord.ts) y la de una tabla pegada; el texto queda como vino y el PDF no ve la marca.
const fuente = {
  ...texto('fuente'),
  renderHTML: (attrs: Record<string, unknown>) => {
    const f = String(attrs.fuente ?? '').trim()
    return f ? { 'data-fuente': String(attrs.fuente), ...(pareceApa(f) ? {} : { 'data-fuente-apa': 'no' }) } : {}
  },
}

export const TablaRotulada = Table.extend({
  addOptions() {
    return { ...this.parent!(), View: VistaTabla }
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      titulo: texto('titulo'),
      fuente,
      // «contenido»: el PDF reparte el ancho de las columnas según su texto (2026-11-09; el cuadro de un oficio con varios
      // CUI). Se conserva al editar; vacío, columnas iguales como siempre.
      anchos: texto('anchos'),
      // La hoja de cálculo (2026-11-12, extensiones/hoja.ts): la primera columna se numera sola, y las líneas del PDF
      // ('' como siempre, 'filas' o 'cuadricula').
      numerar: {
        default: false,
        parseHTML: (el: HTMLElement) => el.hasAttribute('data-numerar'),
        renderHTML: (attrs: Record<string, unknown>) => (attrs.numerar ? { 'data-numerar': '' } : {}),
      },
      lineas: texto('lineas'),
      // El estilo de la tabla (2026-11-12): '' (el institucional de siempre), 'cebra' (filas alternas con fondo tenue),
      // 'realce' (el encabezado con fondo), 'completo' (los dos) o 'datos' (2026-12-07, el de Consolidados: cabecera
      // gris y líneas finas). `vertical`: 'centro' centra el texto de arriba abajo.
      estilo: texto('estilo'),
      vertical: texto('vertical'),
      // La orientación de la PÁGINA del cuadro (2026-12-02): '' (automático: la decide el ancho que pide su contenido,
      // orientacionTabla.ts), 'horizontal' o 'vertical'. `horizontal`, el interruptor de 2026-11-10, se conserva para
      // los documentos ya guardados y el generador lo lee como 'horizontal'.
      orientacion: texto('orientacion'),
      horizontal: {
        default: false,
        parseHTML: (el: HTMLElement) => el.hasAttribute('data-horizontal'),
        renderHTML: (attrs: Record<string, unknown>) => (attrs.horizontal ? { 'data-horizontal': '' } : {}),
      },
      // El CONSOLIDADO del que sale la tabla (2026-11-12; Qillqa, tabla `consolidados_documento`) y la versión que muestra:
      // con ellos el editor la pone al día y abre su panel (agregar por CUI, quitar, mover, columnas). El PDF los ignora.
      consolidado: texto('consolidado'),
      consolidado_version: texto('consolidado_version'),
    }
  },
})
