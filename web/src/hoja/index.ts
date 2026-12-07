// @qillqa/tiqsi/hoja — la tabla del editor como hoja de cálculo (2026-11-12), común a todos los editores de TipTap de la
// plataforma (Gestión documental, Proyectos de ley, el informe de la Semana, los cuadernos de Inteligencia Legislativa).
// Aquí, lo que no pinta: la lógica pura (hoja.ts, formulas.ts), las extensiones del esquema (TablaRotulada, FilaHoja,
// CeldaAlineada, CabeceraAlineada, HojaAutomatica, VistaHoja) y las órdenes (comandosTabla.ts). La barra, el menú del clic
// derecho y las manijas están en `@qillqa/tiqsi/hoja/editor`. Todo con `.ts` en las importaciones: lo carga también Node
// (el servidor de edición simultánea) sin compilar. El formato del nodo tabla: docs/arquitectura.md de Qillqa, §42.
export * from './formulas.ts'
export * from './hoja.ts'
export * from './TablaHoja.ts'
export * from './TablaRotulada.ts'
export * from './TablaAlineada.ts'
export * from './comandosTabla.ts'
export * from './orientacionTabla.ts'
