// @qillqa/tiqsi/editor — las piezas del editor tipo Word de la plataforma (2026-11-15, el editor común), lo que no pinta:
// las extensiones de TipTap que la barra usa (nota al pie, sangría, salto de página, buscar y reemplazar, control de
// cambios, resaltado, color, comentario, el pegado de Word) y `soporte`, que dice qué herramientas sabe guardar un editor.
// Nacieron en Qillqasqa (Gestión documental) y bajan aquí sin cambiar su esquema: los mismos nombres, atributos y HTML, así
// que un documento guardado se abre igual. Cada editor elige cuáles monta según lo que sabe guardar (la nota de un
// estudio, la parte de un informe en LaTeX, el cuerpo de un documento oficial). La barra, el menú flotante y la caja del
// editor están en `@qillqa/tiqsi/editor/barra`. Todo con `.ts` en las importaciones: lo carga también Node (el servidor de
// edición simultánea de Qillqasqa) sin compilar.
export * from './NotaAlPie.ts'
export * from './fuenteDeNota.ts'
export * from './SangriaParrafo.ts'
export * from './SaltoPagina.ts'
export * from './BuscarReemplazar.ts'
export * from './ControlCambios.ts'
export * from './cambios.ts'
export * from './Resaltado.ts'
export * from './ColorTexto.ts'
export * from './MarcaLista.ts'
export * from './ListasSanas.ts'
// listas.ts no entra aquí: su `Nodo` es el mismo que reexporta ordenarWord y `export *` lo dejaría
// ambiguo. Quien lo necesite lo importa por su ruta (`@qillqa/tiqsi/editor/listas.ts`).
export * from './Comentario.ts'
export * from './ordenarWord.ts'
export * from './PegadoNotas.ts'
export * from './soporte.ts'
export * from './Ortografia.ts'
export * from './revision.ts'
