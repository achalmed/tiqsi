// Lo puro de `Desplazable` (desplazable.tsx): cómo se comporta una columna según lo que mide.

/** Cómo se comporta la columna según lo que mide (2026-11-13, Edison: «no puedo deslizar verticalmente con el táctil,
 *  incluso tiene algo de resistencia al scroll del mouse», en Mesa de Partes, Directorio, Contactos y Proyectos; y en la
 *  tabla de Análisis «el botón de desplazamiento no aparece, solo abajo al medio de la tabla»).
 *
 *  - `contener` (`overscroll-behavior: contain`): solo si ELLA se desplaza y la pantalla es ancha con ratón. Una caja con
 *    `contain` que no tiene a dónde ir se quedaba con el dedo y frenaba la rueda: el gesto no pasaba a la página.
 *  - `suelta` (`overflow: visible`): en el celular o la tableta (`angosta`), si su contenido cabe entero (la página es la que
 *    se desplaza), la columna deja de ser una caja de desplazamiento. Así lo pegajoso de dentro (las flechas de
 *    `TablaDesplazable`, una cabecera) se pega a la ventana y no a una caja quieta. Si un día el contenido no cabe (la
 *    columna tiene alto propio), vuelve a desplazarse sola en la medida siguiente (puro). */
export function modoColumna(m: { scrollHeight: number; clientHeight: number; scrollWidth: number; clientWidth: number }, angosta: boolean) {
  const desborda = m.scrollHeight > m.clientHeight + 1
  // 6 px: el área de toque invisible de un botón pequeño asoma unos píxeles por el borde y no es contenido ancho.
  const ancha = m.scrollWidth > m.clientWidth + 6
  return { contener: desborda && !angosta, suelta: angosta && !desborda && !ancha }
}
