// @qillqa/tiqsi/hoja/editor — lo que pinta la tabla como hoja de cálculo: la barra de la tabla (barra de fórmulas y sus
// menús), el menú del clic derecho y las manijas (letras, números, arrastrar, anchos, rellenar). Un editor que monta las
// extensiones de `@qillqa/tiqsi/hoja` pone `<BarraTabla editor={…} />` y `<ManijasTabla editor={…} />` junto a su área.
export { BarraTabla, COLOR_FONDO, MenuTabla, enElCursor, useMenuTabla, type EstadoMenuTabla } from './MenuTabla.tsx'
export { default as ManijasTabla } from './ManijasTabla.tsx'
export { estiloTabla, estiloTablaBase } from './estiloTabla.ts'
