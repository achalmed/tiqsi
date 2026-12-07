// @qillqa/tiqsi/editor/barra — lo que pinta el editor tipo Word de la plataforma (2026-11-15, el editor común): la barra
// completa de redacción (la de Gestión documental: deshacer, formato, listas, sangría, enlace, nota al pie, tabla, buscar y
// reemplazar, control de cambios, «Más», el contador de palabras y el menú flotante), sus herramientas con estado y los
// estilos del contenido; y `EditorComun`, la caja que la monta sobre un editor ya creado. Quien la usa le dice qué pone
// primero (`antes`), qué pone al final (`extras`) y si se pinta según su esquema (`segunEsquema`), para no ofrecer lo que
// no sabría guardar.
export {
  default as BarraFormato, Boton, MenuTabla, barraFija, barraPanel, editorVivo, estiloContenido, estiloHerramientas, insertarNota,
  lista, ponerEnlace, useHerramientasEditor, useMenuTabla, AYUDAS_DOCUMENTOS, AYUDAS_GENERALES, type AyudasBarra,
  type EstadoMenuTabla, type HerramientasEditor,
} from './BarraFormato.tsx'
export { default as PanelCambios } from './PanelCambios.tsx'
export { default as MenuFlotante } from './MenuFlotante.tsx'
export { default as EditorComun } from './EditorComun.tsx'
export { abreMenuTexto, accionesTexto, cursorAlClic, type GrupoTexto, type ItemTexto } from './MenuTexto.tsx'
