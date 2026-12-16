---
tipo: changelog
estado: activo
---
# CHANGELOG — tiqsi

## [Unreleased]

- **El desplazamiento de tablas y columnas no mide en cada cuadro** (2026-12-14, Edison, sobre el táctil del celular:
  «al correr rápido se lentea»): `TablaDesplazable` y `Desplazable` agrupan ahora en un solo cuadro
  (`requestAnimationFrame`) el cálculo que repetían en cada evento de `scroll`, y `Desplazable` dejó de escribir
  `overflow`/`overscroll` al desplazar (solo cambian con el tamaño: se ajustan en el `ResizeObserver`). Menos reflujo
  forzado, el dedo más suelto.

- **El mosaico se acomoda a cada pantalla** (2026-12-13). `FranjaTitulo` gana tres formas: `portada` (la del Inicio,
  con el saludo grande), `compacta` (para la pantalla que es sobre todo una lista) y `apilada` (el título arriba y las
  acciones debajo, en paneles angostos). `Tesela` acepta `aviso` (ámbar: algo espera revisión, sin ser un error),
  `BotonRedondo` entrega el evento del toque, se exporta `SOMBRA` y una pieza en tinta respeta «menos movimiento»
  aunque también lleve la entrada escalonada.

- **El mosaico: las piezas con que cada módulo arma su pantalla** (`web/src/mosaico.tsx`, 2026-12-13). Nacieron en el
  Inicio de Qillqa y ahora son comunes: las superficies `FICHA`, `FICHA_MENOR` y `TINTA` (fondo de tinta y letra de
  papel, que se invierte sola en la apariencia oscura), `FranjaTitulo` (rótulo, título grande, línea de contexto con
  cifras y la derecha libre para el buscador o la acción principal; se compacta en el celular y en un panel angosto),
  `TarjetaTinta` (la cifra que manda con su desglose en barras finas que filtran), `Tesela` y `FilaTeselas` (el resumen
  de una lista, que filtra), `CapsulaCifra`, `CifraEnLinea`, `Anillo`, `BotonRedondo`, `VacioFicha`, y los estilos
  `aTinta`, `filaVelo` y `filaElegida`. Solo usan tokens del tema: valen también dentro de `SiempreOscuro`. Lo puro
  (`mosaicoPuro.ts`: qué parte de un total es una cifra, si un desglose cabe en su total, qué cifras entran en la
  línea de contexto) tiene sus pruebas en `web/pruebas/mosaico.test.ts`.
- **Los gráficos responden al cursor: una pieza común** (`web/src/cursor.tsx`, 2026-12-13). `resaltar` deja en tinta
  plena la marca (barra, punto, tramo) que está bajo el cursor, el foco del teclado o el dedo y baja las demás a un
  tercio; `CuadroCursor` es el cuadro oscuro pequeño con la categoría y su valor, y `useCuadro` lo coloca en un gráfico
  que no trae su propia ayuda. Las marcas entran una sola vez (`crece-x`, `crece-y`, `traza`, con `turno`) y todo se
  apaga con `prefers-reduced-motion`. Es CSS de pantalla: el SVG que se exporta no lleva nada de esto.
- **`GraficoBarras` y `GraficoTemporal` en tinta, finos e interactivos** (`web/src/grafico.tsx`, 2026-12-13). Barras de
  8 px con la mayor en tinta y el resto tenue, columnas de 56 px como mucho, cifras tabulares, cuadro con el valor al
  pasar y Tab, Intro o espacio con el teclado. El relleno por defecto pasa del azul del acento a la tinta del anfitrión,
  también en la imagen exportada; quien pase `relleno` conserva el suyo.
- **`ListaBarras`** (`web/src/grafico.tsx`, 2026-12-13): un ranking como lista, con el nombre a la izquierda, el valor a
  la derecha en cifras tabulares y una barra fina que crece al entrar; en un contenedor angosto la barra baja a su
  propio renglón.

- **`Cifra` acepta `formato`** (`web/src/estilo.tsx`, 2026-12-13): la ficha puede contar en céntimos y mostrarse como
  dinero (lo usa la rendición de Yupay); el número no se parte en dos renglones.

- **`entrada` ya no anula a `levantar`** (`web/src/movimiento.tsx`, 2026-12-13): la entrada declaraba su fotograma
  final y se quedaba aplicada (`both`), así que la animación ya terminada mandaba sobre `transform` y la tarjeta no se
  levantaba al pasar el cursor (medido en la lista de semanas y en Proyectos de ley). Ahora solo declara la partida y
  usa `backwards`: al terminar, el elemento vuelve a sus propios estilos (también su opacidad, si la tiene).

- **`imagenInclinada` y una `Cuenta` que no baja de cero** (`web/src/movimiento.tsx`, 2026-12-13):
  `imagenInclinada(ev)` pone como imagen del arrastre una copia inclinada de la tarjeta (respeta «reducir
  movimiento»), para que todo tablero arrastre igual; `<Cuenta>` ya no pinta un número negativo en su primer cuadro.

- **`Cifra` cuenta hasta su valor** (2026-12-13): el número de una `Cifra` se pinta con `<Cuenta>`, así que toda
  franja de cifras de los módulos se anima igual y respeta «reducir movimiento» (`web/src/estilo.tsx`).

- **El movimiento común** (`web/src/movimiento.tsx`, 2026-12-13): `entrada(orden)` para lo que llega a la pantalla,
  `levantar` para una tarjeta en la que se hace clic y `<Cuenta n>` para una cifra que cuenta hasta su valor; respetan
  «reducir movimiento». Y `avisoBreve(texto, accion?)`: el aviso breve del anfitrión con su «Deshacer».
- **Un solo botón de ocultar y mostrar** (2026-12-13, Edison: «hay varios íconos de abrir y cerrar, debe ser homogéneo
  en todos los módulos»). `BotonRecoger` y `PestanaPanel` aceptan `lado="arriba"` para una barra que se recoge hacia
  arriba, y llegan `AsaLista`, `RielLista` y `ANCHO_RIEL` para una lista con su detalle al lado: el asa va sobre la
  línea que las separa y el riel queda en lugar de la lista (`web/src/recoger.tsx`).

- **Notas adhesivas, una pieza para todos los módulos** (2026-12-13). `<NotasAdhesivas entidad="persona:5" />`
  (`web/src/adhesivas.tsx`, `@qillqa/tiqsi/adhesivas`) pinta los apuntes pegados a un registro por su clave del mapa, y
  con `variante="icono"` los deja tras un icono con su número. Papel pastel con borde fino, una línea tenue con quién,
  cuándo y para quién, y el editor en su sitio: seis papeles, «Solo para mí» o «Compartida», «Fijar arriba» y
  «Recordar el…». Las guarda el anfitrión por sus servicios `adhesivas.*`; sin ellos, o si fallan, la pieza no pinta
  nada. Lo puro (tonos en claro y oscuro, fechas, la línea) está en `web/src/adhesivasPuras.ts`, con su prueba de
  contraste (`web/pruebas/adhesivas.test.ts`).

- **Recoger un panel lateral** (2026-12-11, Edison: «ocultar y mostrar secciones… en todos los módulos»): `usePanelRecogido(clave)` recuerda en el aparato si una columna está
  oculta; `BotonRecoger` la recoge desde su encabezado y `PestanaPanel` la devuelve (`web/src/recoger.tsx`).
- **La tabla «Como en Consolidados»** (2026-12-07). Es un estilo nuevo del menú de la tabla (`estilo: 'datos'`): la
  cabecera sobre el gris de superficie con una línea más firme debajo, una línea fina entre filas, sin rayas verticales
  y con cifras tabulares, como la tabla de Consolidados. El PDF lo compone el serializador de qillqasqa. De paso,
  «Encabezado con fondo» deja el tinte vino de la identidad antigua y usa el mismo gris que ya tenía en el PDF.

- **La marca de la copia en el grupo de Telegram, para cualquier lista** (2026-12-07). El 2026-12-07 alguien marcó en
  Telegram Desktop la casilla de moderación que borra TODOS los mensajes de un bot, y en el sistema que lo usaba nadie
  pudo decir después de qué registros se había ido el aviso. `copiasTelegram.ts` reduce las copias que sirve el chat
  («conversaciones.v1», `copias_telegram`) a uno de tres estados —está en el grupo, lo tuvo y se quitó, nunca salió— y
  `MarcaCopiaTelegram` (en `@qillqa/tiqsi/estilo`) lo dibuja en la línea tenue de una fila: un punto apagado, un ARO
  HUECO en tinta, o una raya apagada. Sin pastillas, sin colores y sin emojis; el detalle (tema, mensaje y fecha) va en
  el rótulo emergente, porque con las palabras puestas la fila de la Mesa de Partes apretaba lo demás y a 375 px el
  borde cortaba la marca (visto en pantalla ese mismo día). Una lista ancha puede pedirlas con `palabras`.
  **Sin el dato no se pinta nada**: `estadoDeCopias(undefined)` es `null` (no se sabe) y `estadoDeCopias([])` es «nunca
  salió». Un hueco en la fila mentiría cuando lo que pasa es que el chat no contestó. La entrada se llama `@qillqa/tiqsi/copias-telegram`,
  como las demás del paquete (minúsculas y guion), con `./copiasTelegram` dejado como alias del mismo archivo para no
  romper un import que haya quedado por ahí.

- **La línea que gobierna desde la ficha la copia de un aviso en Telegram** (2026-12-07). El 2026-12-07, al querer
  borrar UN aviso del bot desde Telegram Desktop, «Delete all from Qillqa» borró TODOS los mensajes del bot del grupo;
  ese menú es de Telegram y no se puede cambiar, así que lo que el sistema manda al grupo se gobierna desde la ficha
  del registro. La pieza compartida es `web/src/copiaTelegram.tsx` (`@qillqa/tiqsi/copia-telegram`): una línea de texto
  tenue que dice en qué tema está el aviso y desde cuándo —o que se quitó, o que nunca salió— y dos acciones escritas,
  **Quitar de Telegram** (con confirmación; no toca nada del sistema) y **Volver a enviar** (vista previa editable y la
  opción de citar un aviso anterior). Vive aquí porque la montan tres fichas de tres repos —documento, actividad,
  recibido— contra cuatro endpoints `…/telegram` que cada módulo pone sobre su propia base; lo único que recibe es esa
  base, el nombre de lo que se anuncia y si quien mira puede escribir. El peso normal y las minúsculas de las acciones
  van en la pieza, no en el tema: la montan también las ventanas sueltas de los módulos, que no traen el tema de
  Qillqa. Si el anfitrión es de otra versión, la línea lo dice y deja las acciones apagadas, nunca da error.
  **La línea habla de la ÚLTIMA copia**: volver a enviar no retira el aviso anterior (ese es su punto), así que
  un registro reenviado tiene más de una copia viva; se ordenan de la más nueva a la más vieja y, si queda
  alguna más, se dice («y una copia anterior»), para que quitar una y que la línea siga diciendo «en el grupo»
  no parezca un fallo.

- **Las notas al pie vuelven a numerarse en el editor** (2026-12-03). Todas salían «1». El contador CSS vivía bajo la
  clave `'& .ProseMirror'` de `estiloContenido`, y quien usa esos estilos añade casi siempre su propia clave
  `'& .ProseMirror'` con el alto y la letra: en JavaScript la segunda reemplaza la primera entera, así que el
  `counter-reset` desaparecía sin que nadie lo notara. Ahora el contador se crea en el CONTENEDOR del editor, donde
  ninguna hoja de estilos de más abajo lo pisa, y quien monta el editor puede además fijar desde qué número arranca
  (`counterReset: 'nota <n>'`), para seguir la numeración del PDF entre partes.

- **La barra del editor deja de narrar el formato que ya se ve** (2026-12-03). Bajo la barra había un renglón fijo,
  «Formato aquí: resaltado · título de artículo… Quitar», que decía en palabras lo que los botones ya muestran
  activos y lo que el texto ya enseña, y repetía un «Quitar» que vive en el botón de quitar formato y en el menú del
  clic derecho. Escribiendo el articulado del PL-2026-010 esa línea estaba siempre puesta: «no es necesario que
  aparezca esta opción; cuando sale así, distrae» (Edison). Lo que NO se ve solo —una sugerencia de cambio sin
  aceptar— se sigue diciendo ahí, con su «Ver cambios».

- **La nota al pie puede tomar su referencia de una fuente del expediente** (2026-12-03). El diálogo de la nota era
  un recuadro vacío: la referencia se tecleaba entera, a mano, cada vez, y así es como un proyecto de ley acaba con
  «op. cit., p. 39» repetido quince veces, que no es APA 7 ni se puede verificar, mientras la referencia completa ya
  estaba escrita en el expediente. Ahora la barra acepta `fuentesDeNota`, que el anfitrión pasa (Qillqa, las de su
  proyecto de ley; quien monta el editor sabe cuáles son y en qué orden), y el diálogo las ofrece bajo el texto: un
  toque y la referencia entra, sin pisar lo que ya decía, de modo que se le puede añadir «, p. 39» o citar dos obras
  en la misma nota. Lista ordenada con su línea tenue de porqué, no pastillas; buscador a partir de seis fuentes;
  44 px con el dedo. Sin esa prop el diálogo es el de siempre: Gestión documental no cambia. La lógica pura (la
  búsqueda sin tildes y cómo entra la referencia), en `editor/fuenteDeNota.ts`.

- **Las disposiciones complementarias no cuelgan del último punto** (2026-12-02, Edison). Los ordinales escritos
  («PRIMERA.-», «SEGUNDO:») titulan en el documento administrativo peruano las disposiciones complementarias de una ley
  y los acuerdos de una moción: van siempre al ras. El reconocedor los trataba como cualquier marca que empieza en 1, y
  una marca que empieza en 1 abre SUBLISTA del nivel abierto, así que «2. Acceder al debido procedimiento» seguido de
  «PRIMERA.- La presente ley entra en vigencia» metía la disposición dentro del último derecho, y así salía en el PDF.
  Ahora esas dos familias cierran lo que haya abierto y empiezan su propia lista (`SIEMPRE_DE_RAIZ`, en
  `editor/listas.ts`). El literal dentro de su numeral («1.» con sus «a)», «b)»), que es la estructura normal de un
  artículo, sigue colgando: las dos cosas tienen su prueba.

- **Las listas escritas toman su formato solas, y el cartel se fue del editor** (2026-12-02, Edison: «esto debería ser
  automático… y con opción manual, pero ya dentro de opciones, no como notificación, porque ocupa espacio y distrae»).
  `useHerramientasEditor` da formato a las listas escritas («1.», «1.1.», «I.», «a)», viñetas) **al cerrar la línea**
  (Enter) y al salir del texto, que es cuando hay algo que decidir: el reconocedor necesita la secuencia, y un «1.» solo
  es prosa hasta que llega el «2.». Se formatea únicamente lo que está ANTES del bloque del cursor —la línea en curso no
  se toca— y, dentro de eso, solo el tramo que de veras cambió (`tramoDeListas`, en `editor/ordenarWord.ts`), porque en
  edición simultánea reescribir el texto entero movería el cursor de los demás y llenaría el historial. Va en UNA
  transacción de ProseMirror: ella mapea el cursor y un solo Ctrl+Z devuelve el texto como estaba (probado en pantalla).
  El control a mano y el interruptor que apaga el automático («Darlo automáticamente al terminar cada línea», guardado
  por navegador para quien va a pegar algo que no quiere que se toque) viven en el menú «⋯», no en un cartel. La franja
  `avisoWord` ya no existe: lo que queda por ordenar y el sistema no hace solo —las notas «[1]» sueltas al final, los
  párrafos en blanco de relleno— se dice en la misma línea tenue donde la barra dice las palabras, y de ahí se ordena
  (`resumenPendiente`). 3 pruebas nuevas.

- **La orientación de la página de un cuadro: automática, horizontal o vertical** (2026-12-02, Edison: «debo tener en
  el editor opción de poder cambiar a horizontal o vertical una tabla, y debe ser automático también dependiendo de la
  información que contenga»). El nodo de la tabla gana `orientacion` ('' automático, 'horizontal', 'vertical') y el
  menú de la tabla, en «Página», sus tres estados con la marca en el que rige. En automático el propio menú dice qué
  va a salir («Orientación automática: ahora sale horizontal»), porque `orientacionTabla.ts` mide lo mismo que el
  generador del PDF: la suma de los pisos de las columnas, el ancho que el contenido pide como mínimo para que ninguna
  palabra se parta. Los dos lados pasan los mismos casos de `web/pruebas/casos-hoja.json` («orientaciones», con cuadros
  reales del PL-2026-010), así que el menú no puede anunciar una cosa y el PDF imprimir otra. Va en el menú y no en un
  aviso sobre el texto: los controles no ocupan sitio ni distraen. El interruptor `horizontal` (2026-11-10) se conserva
  para los documentos ya guardados y vale como 'horizontal'.

- **El formato de las listas escritas a mano ya no vuelve a avisar** (2026-12-02, Edison: «doy formato y luego me
  vuelve a aparecer»). El aviso y el botón llamaban a la misma función, así que no era que la detección contara formas
  que el formateo no sabía convertir: era que `ordenarTextoWord` **no convergía**. Armar una lista cambia el vecindario
  del párrafo de al lado, y una marca que había quedado como prosa porque nada la continuaba («• Respetar…») resultaba,
  en la pasada siguiente, el encabezado de la lista recién formada debajo: el aviso volvía con una cuenta nueva y cada
  pulsación se tragaba un párrafo más dentro de la lista. Dos cosas: en `editor/listas.ts`, una marca sola solo vale
  como encabezado si de ella cuelga una sublista **escrita a mano** (`hijas`), no una lista que ya estaba y se absorbió
  (que ahora queda en los `crudos`, así el texto vuelve entero si el nivel no era lista; los párrafos vacíos, igual); y
  en `editor/ordenarWord.ts`, el ordenado se repite hasta que una vuelta no arma nada (tope de tres). Medido sobre 4000
  documentos al azar: antes quedaban 1673 avisando después de dar formato; ahora, ninguno. 6 pruebas nuevas, una de
  ellas de propiedad (600 documentos de una serie reproducible).

- **La franja de la ruta, en el contrato común** (T1 del Taller, 2026-11-28;
  `../qillqa/docs/plataforma/propuesta-taller-de-produccion.md`). `FranjaDeRuta` es la misma franja para un escrito, un
  post y un proyecto de ley: la cabecera plegable con la etapa en que va, la barra con un tramo por paso **agrupado por
  etapa** y la lista de pasos; el detalle de cada paso lo inyecta el módulo, que es lo único que cambia entre ellos.
  Vive aquí porque la usan Yachay y Qillqasqa, y ninguno puede importar del otro. Los tipos y lo puro van aparte
  (`rutaPura.ts`, subruta `@qillqa/tiqsi/ruta`), sin React ni MUI, para que las pruebas de Node de un módulo los
  carguen. Lo que falta se pinta neutro, no rojo: «todavía no» no es un error. 6 pruebas.

- **El corrector distingue la lengua del documento** (2026-11-28). `editor/Ortografia.ts` recibe `lengua` y
  `editor/diccionario.ts` guarda lo sabido por lengua: un documento en inglés se revisa con el diccionario inglés y
  con las palabras que valen ahí, y las reglas de la guía de redacción, que son del despacho, solo rigen en español.

- **El corrector del editor, con el diccionario del despacho** (2026-11-28, pedido de Edison). `editor/Ortografia.ts`
  marca lo que no está en ningún diccionario y lo que señala la guía de redacción (`editor/revision.ts`: dos espacios,
  el espacio antes de la coma, la raya de inciso, la sigla pluralizada con ese minúscula, «y» antes de i-, «de el») y,
  más tenue, lo que solo es probable (concordancia de número, «mas» sin tilde). Son decoraciones: no tocan el
  documento, no viajan a Yjs y no cambian el esquema, así que la extensión va en la lista del editor y no en el
  esquema que comparte el servidor de edición simultánea. Se enciende y se apaga en caliente (`ponerOrtografia`). El
  cliente (`editor/diccionario.ts`) manda al servidor solo las palabras que todavía no sabe, sueltas y sin contexto:
  el documento no sale del editor. En el clic derecho sobre algo marcado, el menú del texto ofrece primero las
  sugerencias y «Agregar al diccionario del despacho». Lo puro está en `editor/palabras.ts`, con sus pruebas
  (`web/pruebas/ortografia.test.ts`): en JavaScript `\w` es solo [A-Za-z0-9_] aunque lleve la bandera `u`, y partía
  cada palabra en su primera tilde.

- **La numeración de varios niveles ya se puede pedir** (2026-11-28). «1.1.», «1.1.1.» solo nacían al
  reconocer un texto pegado: desde la barra no había manera de activarlas (Edison: «no hay opciones
  de nivel 2 y nivel 3, como 1.1. o 1.1.1., ¿o cómo se activa eso?»). El menú de variedades tiene
  ahora una sección «Varios niveles» con dos entradas: numerar toda la lista compuesta, o devolver a
  cada nivel su marca (1. · a) · i)). Se aplica a la lista ENTERA desde la de más afuera, como la
  «lista multinivel» de Word, porque una sublista compuesta bajo una raíz que no lo es no querría
  decir nada. La etiqueta se arma con la del padre, así que el navegador y LaTeX la recalculan solos
  al reordenar, insertar o borrar.

- **Las listas se mantienen sanas mientras se edita** (2026-11-28, tercera vuelta, `ListasSanas`).
  Edison probó el editor a conciencia —Enter, Tab, borrar, dar formato dos veces— y la estructura
  se rompía enseguida: elementos donde no se podía escribir, numeraciones que volvían a 1, un
  nivel 3 que aparecía como nivel 1. Al mirar el documento guardado estaban las tres causas, y las
  tres eran de ESTRUCTURA, no de pintura:
  · `listItem` SIN contenido (seis en un solo documento). El esquema exige que un elemento empiece
    por un párrafo; sin él no hay dónde poner el cursor («no deja escribir») y, como el elemento
    existe igual, el PDF lo numera y corre la cuenta de los que siguen.
  · Dos listas HERMANAS pegadas, del mismo tipo: el navegador y LaTeX cuentan cada una por su lado,
    así que la segunda vuelve a empezar en 1 («está en 1 cuando debe ser 3»).
  · Un `listItem` que empieza por una sublista, sin párrafo propio: se veían dos marcas seguidas
    («2.» y «2.1.»), que es lo que parecía numeración duplicada.
  La extensión repara al abrir el documento (los que ya se guardaron rotos) y tras cada cambio. Cada
  reparación es la mínima —poner el párrafo que falta o unir dos nodos que nunca debieron
  separarse—; nunca borra, y una lista cortada que declara su arranque («empieza en 7») no se toca.

- **De dónde salían esos elementos rotos: no quedó probado.** Lo que se escribió aquí al principio
  , que `marcarNivelDeLista` resolvía la posición sobre un `state` viejo, era falso: TipTap encadena
  el estado (`createChainableState`), así que dentro de una cadena `state` ya refleja la
  transacción. El comando se dejó sobre `tr.doc` y `tr.selection` porque es más explícito, pero no
  era la causa. La hipótesis que encaja con el documento donde aparecieron, que estaba en edición
  simultánea, es `y-prosemirror`: con el esquema cambiado borra el `Y.Text` que no sabe leer y deja
  el elemento sin su párrafo. La reparación no depende de acertar el origen.

- **Un elemento solo, pegado debajo de otra lista, también baja de nivel** (2026-11-28). `sinkListItem`
  necesita un hermano anterior bajo el que colgar el elemento, así que en el PRIMERO de una lista no
  podía hacer nada: ni el Tab ni el botón («sigue el problema, no puedo hacer el tab aquí ni usar el
  botón»). Si justo encima hay otra lista, es la misma lista partida por una edición: se unen, que
  en Word dos listas pegadas no existen, y entonces sí se puede. Y una lista que NO declara marca
  propia, la que nace del botón o del menú «+» debajo de otra, se une sola: era lo que hacía que la
  numeración volviera a empezar en 1 a media página.

- **El Tab no se le escapa al editor** (2026-11-28). Si el atajo devolvía `false` —el primer elemento
  de una lista no puede hundirse más, un párrafo sin sangría que ya está al margen—, ProseMirror
  dejaba pasar el evento y el navegador mandaba el foco al siguiente control de la página: el
  redactor se encontraba de golpe fuera del documento. Ahora el editor se queda la tecla siempre,
  salvo en una tabla, donde Tab sigue moviendo de celda.

- **El «+» ya no sale dentro de una lista** (2026-11-28). Se dibuja a la izquierda del cursor, que es
  justo donde va la marca del elemento, y la tapaba en todos los niveles; un elemento vacío es lo
  más normal del mundo mientras se escribe la lista. Además la marca lleva `pointer-events: none`:
  un clic sobre ella llega al párrafo en vez de quedarse en el aire.

- **La numeración compuesta se recalcula sola en pantalla** (2026-11-28). «1.1.», «2.3.» se pintan
  con `counters(list-item, ".")` en vez del prefijo congelado en el atributo: el navegador la
  rehace al reordenar, insertar o borrar, igual que `label*` en LaTeX. Antes bastaba mover un
  elemento para que el editor dijera «1.1.» donde el PDF ya decía «2.1.».

- **Toda la variedad de lista, como en Word** (2026-11-28). Una flecha junto a los botones de lista
  abre el catálogo con la marca tal como saldrá: «1.», «1)», «(1)», «1.-», «1°», «a)», «A.», «i)»,
  «I.», «PRIMERO:», «PRIMERA.-» y cuatro viñetas (cuadrada, redonda, hueca y guion), que ahora son
  un atributo de la lista y salen al PDF. Sin elegir viñeta manda la del nivel, que es la identidad
  de los documentos del despacho.

- **Las viñetas se comparan normalizadas** (2026-11-28): Word mezcla «·», «●» y «•» para la misma
  viñeta, y «o», «○» y «▫» para la hueca. Sin normalizar, una lista escrita con dos símbolos
  equivalentes se partía en dos o abría una sublista que nadie pidió.

- **La pantalla escribe la marca que escribe el PDF, y en `::before`** (2026-11-28, segunda vuelta).
  Iba en `::marker`, que casi no admite estilo: no se puede fijar el ancho ni la alineación, y era
  justo lo que faltaba para que «I.» y «II.» arranquen en el mismo punto (enumitem y el navegador
  las alineaban a la derecha). Ahora la marca es un `::before` en posición absoluta con sangría
  francesa. El tipo se lee de `data-tipo` y no de `type`: en HTML los selectores comparan `type`
  sin distinguir mayúsculas, así que `[type="i"]` casaba también con «I» y una lista romana en
  minúscula salía en mayúsculas. Y `--ql-prefijo` se declara vacío en cada lista para cortar la
  herencia: una sublista mostraba «1.a)» donde el PDF ponía «a)».

- **Delimitadores «1.-», «1°» y «PRIMERO:», y ordinales escritos** (2026-11-28). «1.-» es la forma
  del documento administrativo peruano y antes el guion se quedaba pegado al texto. Los ordinales
  —«PRIMERO:», «SEGUNDA.-»— son ahora una lista que se numera con palabras y se renumera sola al
  reordenarla; solo entra lo que el sistema sabe volver a escribir, así que un «DÉCIMO PRIMERO» se
  queda como prosa antes que convertirse en «UNDÉCIMO».

- **La cadena de marcas por nivel: 1. · a) · i) · (1) · (a)** (2026-11-28). Una lista que no dice su
  marca —la del botón de la barra o la que nace de un Tab— toma la que le toca por su profundidad,
  así dos niveles nunca se ven iguales. La misma cadena la usan la pantalla y el motor LaTeX.

- **Dentro de una lista, Tab y los botones de sangría cambian de NIVEL** (2026-11-28,
  `MarcaLista.ajustarNivelLista`). Antes los botones no hacían nada ahí, porque la sangría de
  párrafo se desentiende de las listas; ahora bajan y suben un nivel y le ponen su marca al nuevo.

- **Un párrafo sin marca entre dos elementos es la continuación del anterior** (2026-11-28): en Word
  un punto puede tener varios párrafos. Se reconoce solo cuando lo que viene después continúa la
  lista; un párrafo de cierre, que no la continúa, sigue cerrándola.

- **Las listas escritas a mano, reconocidas en todos sus niveles** (2026-11-28, `editor/listas.ts`). Un texto
  pegado trae la numeración escrita al inicio de cada párrafo; `ordenarWord` solo conocía la forma del
  portapapeles de Word («1.» y DOS o más espacios), así que con un espacio o sin ninguno no entraba nada.
  Ahora se reconocen «1.», «1)», «(1)», «1.1.», «2.3.1», «I.», «iv)», «A.», «a)», las viñetas y la «o» hueca
  de Word, y se arman en los niveles que corresponden. El guardián contra el falso positivo es la SECUENCIA,
  no los espacios: una marca abre lista solo si otra la continúa (1 → 2 → 3) o si cuelga de la que está
  abierta (1.1 bajo 1.); una marca suelta se queda como prosa. `ordenarListas` hace solo esto, sin tocar
  vacíos ni notas, y es lo que corre al pegar desde cualquier origen (antes, solo desde Word).

- **`MarcaLista`: el delimitador y el prefijo de una lista numerada** (2026-11-28). Atributos de
  `orderedList` —no nodos ni marcas—, así que el esquema no cambia: «1.» no es lo mismo que «1)» ni que
  «(1)», y la numeración compuesta («1.1.») lleva la del padre. En pantalla la marca se dibuja en `::marker`
  con `counter(list-item, …)`, que respeta desde dónde empieza la lista.

- **`quitarFormato`: «Quitar formato» que dice qué quitó** (2026-11-28). Sin selección, se lleva el tramo
  entero de cada marca del cursor (un enlace pegado se iba a medias o no se iba); y ya no usa
  `unsetAllMarks`, que arrasaba con las sugerencias de cambio y los comentarios anclados. Lo comparten la
  barra, el menú del clic derecho y la barrita flotante.

- **El formato aplicado, en palabras bajo la barra** (2026-11-28). «Formato aquí: negrita · subrayado ·
  lista 1.» con un «Quitar»: la alineación, la sangría, el color o la marca de la lista viven en el menú
  «⋯» y no se veían. Si lo de debajo del cursor es una sugerencia sin aceptar, lo dice y lleva a «Ver
  cambios» (eso verde y subrayado de un pegado con «Sugerir» encendido no es formato y no se quita con un
  botón). El botón activo pasó a tener fondo, no solo color.

- **La sesión leída del propio token** (2026-11-28): `@qillqa/tiqsi/sesion` saca de un JWT el id de la cuenta (`sub`),
  su caducidad (`exp`) y la carga entera, sin verificar la firma —de eso se encarga el servidor—, que es lo que hace
  falta para decidir qué mostrar sin preguntar: si una cuenta o un comentario son tuyos, si la sesión ya venció.
  Estaba escrito seis veces entre Qillqa, Qillqasqa y Rimay: tres sin la conversión de base64url y solo una
  decodificando UTF-8, que es lo que parte un nombre con eñe. Pruebas en `pruebas/sesion.test.ts`.

- **Consolidados: el último disponible, el catálogo de un campo y la presentación del cruce** (2026-11-19): el operador
  `ultimo` (de conjunto) deja el periodo más reciente de cada serie (`Fuente.series`, `Fuente.periodo`; `ultimos`); un
  `Campo.catalogo` dice de qué fuente se eligen sus valores y un filtro `en` puede llevar sus `etiquetas`, que lo describen;
  `presentar_cruce` suma columnas `calculadas` (resta, suma, cociente, variación %), ordena las filas por una columna
  (`ordenar_por`, `descendente`) y fija una `referencia` arriba o abajo; un cruce de cifras que no se suman lo dice
  (`cifras`) y muestra hasta 60 filas por omisión. Pruebas en `tests/test_consolidados.py`.

- **La presentación viaja con la configuración del consolidado** (2026-11-18): `grafico` (tipo, series, ejes y
  referencias, que dibuja el anfitrión) y `anexo` (los registros como anexo del PDF); el motor solo los conserva.

- **El cruce de un consolidado acepta su `limite`** (2026-11-18): 25 valores por dimensión, o los que diga su configuración
  hasta 60; el Perú y sus 25 departamentos son 26 filas (los cuadros de la educación pública de Qillqa).
- **`Campo.sumable`** (2026-11-18): una cifra que mezcla años o territorios (las series del Observatorio) no entra en los
  indicadores del consolidado; el cruce y la agrupación la siguen sumando celda por celda.

- **La cabecera pegada de una tabla en modo página, de vidrio** (2026-11-17, Edison: la elegancia de la barra de Yachay en
  todo Qillqa): `TablaDesplazable` pinta la cabecera y su franja translúcidas con desenfoque, como la barra del marco, en vez
  de un blanco macizo; el contenido se ve pasar por debajo.

- **La fuente escrita a mano, guiada a APA 7** (2026-11-16, Edison: «estrictamente en sistema APA»): `CampoFuente`
  (`@qillqa/tiqsi/editor/CampoFuente.tsx`) es el campo común de la fuente de un cuadro y de una fotografía, con el ejemplo
  (`EJEMPLO_APA`), la forma («Elaboración propia con datos de <referencia APA>» para un cuadro con datos ajenos) y un aviso
  tenue, que no impide guardar, si `pareceApa` es falso; lo usa «Título y fuente del cuadro». La tabla marca en pantalla la
  fuente sin la forma APA (`data-fuente-apa="no"`): su pie lo dice, tenue, para la escrita, la traída de Word y la pegada,
  y se parte en líneas en vez de desbordar. `ordenarWord` deja la fuente de Word como vino y su informe cuenta las que no
  son APA (`fuentesSinApa`). El PDF no cambia.

- **Las fuentes en APA 7, comunes a todos los módulos** (2026-11-16, Edison: «estrictamente en sistema APA, en todo el sistema Qillqa y sus brazos»): `tiqsi/apa.py` y `@qillqa/tiqsi/apa` (web) dan la referencia de un conjunto de datos (traída del Observatorio, que la reexporta), de una norma peruana (la forma de Yachay), de una noticia y de una página, con lo que va en cursiva marcado a pedido (`CURSIVA` para quien dibuja con su letra).

- **Gráficos sin letras ocultas y con la marca** (2026-11-16, Edison: «revisa en todo Qillqa las letras ocultas y alineaciones»): `GraficoBarras` parte el nombre en hasta tres líneas en vez de cortarlo en 28 letras con «…» (la fila crece con sus líneas; `rotulos.partirEtiqueta`); `GraficoTemporal` muestra el periodo entero, girado si son muchos o largos, en vez de cortarlo en 8. La imagen que se copia o se descarga (PNG o SVG) lleva al pie, pequeña y gris, «Qillqa · fecha» (`marcaDeImagen`; regla de la marca de Qillqa); en pantalla no cambia.

- **`estado` en el marco** (2026-11-16): la línea del estado de lo que se trabaja («Última edición…», «En vivo», «Apagar»)
  como propiedad de `PropsMarco`; el anfitrión la pone a la izquierda de las acciones en pantallas anchas.

- **Clic derecho sobre el texto del editor** (2026-11-16, Edison): fuera de una tabla, el clic derecho con ratón abre
  `MenuTexto` con negrita, cursiva, subrayado y quitar formato; la alineación; adentrar y sacar sangría y sus cuatro tipos
  (elegir uno sin sangría entra un paso); cortar y copiar. Dentro de una tabla sigue el menú de la tabla. Mayús + clic
  derecho deja el menú del navegador (ortografía) y con el dedo no se abre (el celular conserva su barra). El clic
  derecho lleva antes el cursor a donde se hizo (`cursorAlClic`), salvo dentro de lo seleccionado: el navegador lo movía
  después y el menú obraba sobre el lugar anterior (en una tabla salía el del texto).

- **Sangría a ambos lados (cita)** (2026-11-16): un cuarto tipo de sangría en el menú «⋯» del editor, para el texto que se
  reproduce literal (el anexo de un oficio). El párrafo entra lo mismo por la izquierda y por la derecha, en los pasos de
  0,75 cm de siempre; en el editor, `padding-left` y `padding-right`. `TIPOS_SANGRIA` es la lista única de tipos con su
  nombre, para cada barra que los ofrece. Sin cambio de esquema: es un valor nuevo del atributo `sangriaTipo`.

- **Una cita o una fórmula dentro de una sugerencia se acepta y se rechaza con ella** (2026-11-16, arreglo; lo halló la
  ayuda de la IA de Yachay, que trae lo de la IA como sugerencia): el control de cambios solo recorría el texto, así que una
  cita (`latex`) marcada como inserción o supresión quedaba marcada después de «Aceptar todas», y el panel partía la
  inserción en dos y no mostraba la cita. `tramos` cuenta los nodos en línea sin contenido y `cambiosDe` los suma al
  cambio en que están (`web/pruebas/cambios.test.ts`).
- **«Ordenar Word» se apaga con su herramienta** (2026-11-15): quien oculta `ordenarWord` en la barra común (el editor de
  escritos de Yachay) ya no recibe el aviso «Parece pegado de Word sin ordenar» ni el orden automático al pegar, que solo
  tienen sentido en Gestión documental. Gestión documental no cambia (no la oculta).
- **El menú flotante ya no tumba las partes de un proyecto de ley** (2026-11-15, arreglo): al pulsar «Escribir» en una parte,
  la pantalla caía con el error #185 de React. `BubbleMenu` y `FloatingMenu` de Tiptap 3 despachan una transacción cada vez
  que cambian `shouldShow` u `options`; `MenuFlotante` los escribía en línea y, en un editor que repinta por transacción
  (`shouldRerenderOnTransaction`, el de las partes), cada repintado despachaba otra. Ahora son constantes del módulo. Gestión
  documental no lo sufría porque su editor no repinta por transacción.
- **El editor común** (2026-11-15, fase G de la escritura en Qillqa; Edison: un editor tipo Word «muy completo, interactivo,
  intuitivo y fácil de usar» para la nota de un estudio, la parte de un informe y Gestión documental):
  - `@qillqa/tiqsi/editor` (lo carga también Node): las extensiones de la barra de Gestión documental, movidas sin cambios
    (`NotaAlPie`, `SangriaParrafo`, `SaltoPagina`, `BuscarReemplazar`, `ControlCambios` y `cambios`, `Resaltado`,
    `ColorTexto`, `Comentario`, `ordenarWord`, `PegadoNotas`) y `soporte`: qué herramientas sabe guardar un editor según su
    esquema (`soporta`, `filtroHerramientas`).
  - `@qillqa/tiqsi/editor/barra`: `BarraFormato` (la barra completa, con sus herramientas, el menú «Más», el contador y el
    menú flotante), `PanelCambios`, `MenuFlotante` y `EditorComun` (la caja que la monta sobre un editor ya creado: barra
    quieta arriba, tabla con su menú del clic derecho, estilos del texto). Opciones nuevas, todas opcionales, que Gestión
    documental no usa: `segunEsquema` (no ofrecer lo que el editor no guardaría; el menú flotante, solo sobre texto
    elegido), `ocultar`, `antes` (lo propio primero), `compacta` (en el celular, lo secundario en «Más» con su nombre) y
    `tactil` (44 px con el dedo). Ordenar lo pegado de Word, solo en un editor con notas al pie.
  - `@qillqa/tiqsi/editor/*`: cada archivo por su nombre (las reexportaciones de Qillqasqa).
  - Dependencias par opcionales: `@tiptap/react`, `@tiptap/extension-text-align`, `-superscript` y `-subscript`.
- **La sección de cada pantalla** (2026-11-15, Qillqa: las pestañas siempre arriba): `ModuloWeb.pantallas[].seccion`, la ruta de la opción del menú a la que pertenece una pantalla, y `OpcionMenu.tambien` con patrones (`:x`, `/*`). Opcionales y aditivos; el anfitrión ya deduce la sección de `volver` sin ellos.
- **`OpcionMenu.tambien`** (2026-11-14, Inteligencia Legislativa): otras rutas que son la misma sección; el anfitrión marca la pestaña también en ellas. Opcional y aditivo.
- **Diseño medido** (2026-11-14): la cifra de `FiltrosFacetados` (lo que queda), 24 px y peso 700 (estaba en 26 y 750, fuera de la escala).
- **Celular, fase 2** (2026-11-13): `plano()` (minúsculas y sin tildes) sale del contrato para las búsquedas locales de los módulos; `Segmentado` de 36 px con el dedo; la cabecera de grupo de `ListaCatalogo` es un botón; `FiltrosFacetados` sin lista desplazable anidada en el celular (filas de 44 px) y la X de cada filtro de tamaño normal; la barra dibujada de `Desplazable` de 6 px en pantallas táctiles y la de la página por debajo de cajones y diálogos (1150); `Cifra` muestra su detalle con un toque (Tooltip); las flechas de `TablaDesplazable` a media ventana en `dvh`; la cáscara mínima ya no recarga ante un 401: avisa «La sesión venció, vuelva a entrar» con su botón.
- **Diseño medido** (2026-11-13, qillqa/docs/plataforma/rediseno-macos.md §Todas las disciplinas): el título de una ventana en la tableta, 14 px (0,95rem daba 15,2, fuera de la escala).
### 2026-11-12 · Escala de diseño de Qillqa

- Tamaños y pesos escritos a mano llevados a la escala de `qillqa/frontend/src/diseno.ts` (letra 11 a 24 px; pesos
  400, 600 y 700; el 500 pasa a 400); colores fijos y controles de menos de 24 px corregidos donde la medición los
  encontró (qillqa/docs/plataforma/rediseno-macos.md §Tercera fase).

- **El anfitrión mínimo da la cuenta completa** (2026-11-12, «Contratos para el motor de órdenes» de Qillqa):
  «identidad.v1» ofrece `por_usuario` y la ficha de la cuenta trae `nombre`, `cargo_vigente`, `es_administrador`,
  `puede_escribir` y `es_invitado`, derivados de `rol` y `activo` como en Qillqa (los permisos exigen la cuenta activa):
  un módulo que corre solo decide igual que montado.

- **`nombres_de_persona`: el criterio común para comparar nombres de persona** (2026-11-12, auditoría de integraciones
  de Qillqa, pendiente 10): `plano`, `clave_nombre` (las mismas palabras en cualquier orden), `mismo_nombre` (casi todas
  las palabras) y `casar` (el único que casa). Lo usan el Directorio, la Mesa de Partes, la Agenda y la Semana.

### Cambiado

- **Lo que nadie oye ya no se pierde en silencio** (2026-11-12, auditoría de integraciones de Qillqa, pendiente 13): el
  repartidor anota en `tiqsi.bandeja` el tipo de evento que sale sin oyente (una vez por tipo y proceso) y lo sigue
  dando por entregado; `Bus.oyentes(tipo)` dice cuántos lo oyen.
- **El expediente consolidado compara identificadores por su forma canónica** (2026-11-12, auditoría de integraciones
  de Qillqa, pendiente 3): `consolidados.numero_pl` (el número de un proyecto de ley como «número-año» sin ceros) y
  `comparable(identificador, valor)`; `filtro_de_enlace` lleva `identificador` y `cumple` compara por él. El proyecto de
  ley cruza así entre la Mesa de Partes («1234-2025»), Inteligencia Legislativa («01234/2025-CR») y Proyectos de ley
  (texto libre). Los filtros que escribe una persona siguen comparando el texto.

- **Sin «Cerrar» abajo donde está la X** (2026-11-12, Edison: «quita el botón Cerrar de abajo donde ya está la X»): la ventana de la tabla (`web/src/hoja/MenuTabla.tsx`) lo pierde y `ventanaZen` ya no dibuja una barra de acciones vacía (`DialogActions` sin botones).

### Añadido

- **Las ventanas «tipo Zen Browser», comunes a todo el sistema** (2026-11-12, Edison: «ese tipo de ventanita en todo nuestro
  sistema […] que sea tipo Zen Browser»). Subruta nueva, sin cambio de contrato: `@qillqa/tiqsi/ventana` (`ventanaZen(paleta,
  { oscuro })`, el aspecto de `Dialog`, `DialogTitle`, `DialogContent` y `DialogActions` para `components` de `createTheme`, y
  `PapelVentana`, el papel por omisión con la X de la barra de arriba, la entrada que crece y la guarda del clic fuera cuando
  hay algo escrito). La usan el tema de la cáscara mínima (claro y oscuro), `SiempreOscuro` y el tema de Qillqa, así que la
  toma toda ventana de un módulo, montado o solo. El porqué de cada regla, en la cabecera de `web/src/ventana.tsx`.

- **La tabla como hoja de cálculo, común a todos los editores** (2026-11-12, Edison: que todos los editores tengan las tablas
  inteligentes, sin módulo nuevo; antes vivía en Qillqasqa y Yachay no podía usarla). Dos subrutas nuevas, sin cambio de
  contrato: `@qillqa/tiqsi/hoja` (lo que no pinta y carga también Node sin compilar: `hoja.ts`, `formulas.ts`, las extensiones
  de TipTap `TablaRotulada`, `FilaHoja`, `CeldaAlineada`, `CabeceraAlineada`, `HojaAutomatica`, `VistaHoja` y las órdenes de
  `comandosTabla.ts`) y `@qillqa/tiqsi/hoja/editor` (`BarraTabla`, `MenuTabla`, `useMenuTabla`, `enElCursor`, `ManijasTabla`).
  TipTap y los iconos de MUI son dependencias par opcionales: un módulo sin editor no los arrastra. Los casos compartidos con el
  espejo en Python (`web/pruebas/casos-hoja.json`) y sus pruebas puras (`web/pruebas/hoja.test.ts`) viven aquí. El formato del
  nodo tabla: `docs/arquitectura.md` de Qillqa, §42.

- **Filtros con la jerarquía de la fuente oficial** (2026-11-12, Edison: «agruparse jerárquicamente según los lineamientos
  oficiales… uno solo, no dos lugares»). `Campo` declara `grupo`, `seccion`, `orden`, `padre` y `etiqueta_filtro`; `Fuente.facetas`
  es el catálogo que `facetas_de` ofrece siempre y en su orden, aunque la tabla no muestre la columna. `FiltrosFacetados` muestra
  la sección (`Faceta.seccion`) encima de sus filtros dentro del grupo.

- **Montos de un periodo** (2026-11-11, Edison pidió corregir «Suma de pim del año», que sumaba el PIM de años fiscales
  distintos). `Campo.periodo` nombra el campo que dice de qué periodo es un monto; `indicadores`, `agrupar` y `cruzar`
  suman solo los del periodo más reciente de lo filtrado (`periodo_vigente`, `sumable`) y lo devuelven (`periodo`,
  `de_otro_periodo`, `grupos.periodos`, `cruce.periodo`) para que el rótulo diga qué año suma. Prueba en
  `tests/test_consolidados.py`.

- **El panel común de filtros, rediseñado** (2026-11-11, Edison: «visualmente hay que ordenarlo mejor… más modernos,
  interactivos e intuitivos»).
  - Arriba, una tarjeta con lo que queda en grande («34 de 54 CUI», prop `unidad`), su barra de proporción, las consultas
    guardadas y «Quitar todo». Contar sobre todo es un interruptor discreto.
  - Un buscador de filtros, para cuando son decenas.
  - Grupos plegables, cada uno con cuántos filtros tiene puestos; se abren solos los que tienen algo puesto y el primero.
  - Lo de pocas opciones (Sí, No, sin dato) se elige en la misma fila, cada opción con su cuenta.
  - Las demás opciones llevan una barra de proporción detrás de su cuenta. Los porcentajes tienen atajos (menos de
    30 %, de 30 a 70 %, 70 % o más).
  - Un filtro sin datos no se ofrece.

- **`facetas_de` omite los códigos sin datos** (2026-11-10, fase 4 del plan de los filtros): como un rango vacío, una faceta
  de códigos (CUI, proyecto de ley) que ningún registro trae no se ofrece, salvo que ya tenga algo elegido.

- **Los consolidados filtran con facetas y el cruce suma** (2026-11-10; fase 3 del plan de los filtros).
  - La configuración lleva `facetas` (lo elegido en el panel común) y `facetas_universo`. `ejecutar` las aplica después de
    los `filtros` fijos y devuelve las `facetas` de las columnas que se muestran (`facetas_de` con `claves`, sin las que
    no sirven: una categoría de un solo valor, un rango sin datos, las personas) y sus `conteos`.
  - Cada faceta va en su grupo (`GRUPOS`: Identificación, Datos, Montos y cifras, Fechas); `describir` las dice en una
    línea, que se suma a `filtros_texto`.
  - `cruzar(..., sumar=)` y el `cruce.sumar` de la configuración: la suma de un monto en cada celda, sus totales y cuántos
    registros no tenían el dato (`sin_dato`); `validar` rechaza sumar lo que no es número.
  - El panel con los conteos del servidor dice cuántos códigos se pegaron (no «encontrados», que no puede saber).

- **El motor común de filtros (facetas)** (2026-11-10; fase 2 del plan de los filtros que aprobó Edison: «conteos
  facetados, dependientes y acumulativos… el cero y la falta de dato son distintos… se cuentan CUI distintos»).
  - `web/src/facetas.ts` (lo puro) y su gemelo `tiqsi/facetas.py` (lo que filtra el servidor), con la misma semántica:
    - Y entre filtros, O dentro de uno;
    - la cuenta de cada opción aplica los demás filtros y no el propio (o, con `universo`, cuenta sobre todo);
    - registros distintos por id;
    - lo vacío es «(sin dato)» y no es 0; en un rango, lo sin dato entra solo si se pide;
    - cascada (`padre`: departamento → provincia → distrito), rangos, fechas y códigos pegados.
  - `facetas_de(fuente)` arma las facetas de una fuente de consolidados según el tipo de cada campo; `contar` da de una
    vez lo que la pantalla necesita.
  - `FiltrosFacetados`, el panel de celular primero:
    - «Se ven N de M»;
    - los filtros puestos en una línea tenue con su «x»;
    - grupos que se abren de un toque;
    - casillas con su cuenta, buscador, «Todos», «Ninguno» y «Solo los elegidos»;
    - «Desde» y «Hasta», y la fuente de cada dato.
  - `ConsultasGuardadas` (con la prop `vista` del panel): abrir, guardar como nueva, guardar los cambios, compartir o
    quitar. Lo guarda el anfitrión por sus servicios `consultas.listar`, `consultas.guardar` y `consultas.quitar`; sin
    ellos no se muestra.
  - Pruebas: `web/pruebas/facetas.test.ts` y `tests/test_facetas.py`.

- **Agregar y ordenar a mano en los consolidados** (2026-11-10; un asesor: «agregar más CUI con solo poner el código…
  permitiendo ordenar manualmente»). La configuración lleva `agregados` (ids de fila que se ven aunque no cumplan los
  filtros; `con_agregados`) y `orden_manual` (ids en el orden de la persona: se reparten los puestos que esas filas ocupan
  en el orden automático, así lo que llega después cae en su puesto; `con_orden_manual`). El resultado trae `ids` y
  `fuera_de_filtros` (lo que está solo por haberse agregado a mano). Una
  fuente que sabe agregar declara `agregar` (la etiqueta del código, «CUI») y su capacidad, `agregar(...)`.

### Cambiado

- **La barra del marco y la cabecera de la tabla, pegadas arriba** (2026-11-09; Edison: «cuando hagamos el desplazamiento
  vertical, la barra de arriba y los encabezados de la tabla no deben ocultarse», en la bandeja con muchos documentos).
  Nuevo `useAltoMarco`: la barra del marco va `sticky` y su alto, a `--marco-alto` del documento (0 si no está pegada);
  lo usan `MarcoMinimo` y el marco del anfitrión. `TablaDesplazable` con `soloHorizontal`, con ratón y pantalla ancha,
  pasa al MODO PÁGINA: la caja no se desplaza (recorta con `overflow-x: clip`), la franja de arriba corre la tabla con
  `transform` y la cabecera (`thead th`) y la franja se pegan bajo `--marco-alto`. La rueda o el panel táctil a lo ancho,
  las flechas y el teclado mueven la franja. En el celular, como antes. `BarraPagina` empieza debajo de lo pegado.

- **La barra de desplazamiento, siempre visible y fina** (2026-11-09). Primero se pasó todo a la nativa (Edison: «como la
  del editor, así de sutil»), pero en Zen la nativa se esconde hasta que uno desplaza y quien no tiene ratón ni rueda se
  quedó sin barra (Edison: «esa barra vertical la usa la secretaria y otros que no tienen mouse»). Ahora `Desplazable`
  vuelve a dibujar la suya, siempre visible, con la medida y el color de la nativa: 4 px del gris de los bordes, 8 bajo el
  puntero, y una franja invisible de 14 px para tomarla. Nuevo `BarraPagina`: la misma barra para las páginas que se
  desplazan enteras (la bandeja), pegada por dentro al borde derecho de la caja marcada con `data-barra-pagina` (la
  tabla de la bandeja, que marca `TablaDesplazable` con `soloHorizontal`) y a lo alto de lo que se ve de ella; sin caja
  marcada, al borde de la ventana (Edison: «está en un lugar incorrecto»). Esconde la nativa de la página y la montan los marcos
  (`MarcoMinimo` y el del anfitrión). Nuevo `barraVertical` (puro). La barra de arriba de `TablaDesplazable` sigue
  siendo una franja nativa sincronizada con la tabla; se retira `barraHorizontal`.

### Corregido

- **Las flechas de `TablaDesplazable` ya no tiritan al desplazar la página** (2026-11-09; Edison: «ese botón se vuelve
  inestable, comienza a saltar, subir y bajar»). Se recolocaban en JavaScript con cada `scroll`, un instante después de
  que el navegador movía la página. Ahora cuelgan de una franja `position: sticky` a media ventana, dentro de una capa del
  tamaño de la caja: las mueve el navegador, al ritmo del desplazamiento. `centroVisible` pasa a `inicioFlechas` (dónde
  están con la página arriba).
- **La rueda sobre una `TablaDesplazable` sin alto propio baja la página** (2026-11-09; Edison: «no puedo hacer el
  desplazamiento vertical en el cuadro 1 y solo funciona con el cuadro 2»). La caja contenía el desplazamiento en los dos
  ejes (`overscroll-behavior: contain`): como se desplaza a lo ancho, el navegador la toma por desplazable y no pasaba la
  rueda a la página. Ahora contiene solo a lo ancho (`overscroll-behavior-x`).

### Añadido

- **`TablaDesplazable`** (web, `tablaDesplazable.tsx`, 2026-11-09; Edison: «algunos usuarios no usan mouse o su laptop no
  acepta moverse con tres dedos… bajar hasta abajo de las tablas para tomar la barra horizontal demora su trabajo»): la caja
  de una tabla ancha o de un tablero de columnas con una barra horizontal fina ARRIBA, pegada a la cabecera, que se arrastra
  (o se toca la pista para saltar); flechas sutiles a la izquierda y a la derecha a media altura de lo que se ve de la tabla
  (la siguen cuando la que se desplaza es la página), solo hacia donde hay más; arriba y abajo en la esquina si la caja tiene
  alto propio (salvo `soloHorizontal`); y el teclado (Tab y las flechas). Puras: `hacia`, `barraHorizontal`, `centroVisible`.
  La usan Consolidados y Administración de Qillqa, la bandeja, las vistas y los pedidos de la Semana de Qillqasqa, y la
  analítica de la Mesa de Partes.
- **`Desplazable`, `barraSutilGlobal` y `useAltoHastaAbajo`** (web, `desplazable.tsx`, 2026-11-09; Edison: «cada columna
  con su propia barra vertical, sutil»): la barra de desplazamiento común. `Desplazable` es la caja de una columna que se
  desplaza por su cuenta y dibuja su propia barra fina y tenue (toma el color del tema, se arrastra, ninguna en el celular),
  porque Firefox y Zen con las barras superpuestas de GTK o de Windows 11 esconden la nativa hasta que uno desplaza, y
  ningún CSS lo impide. `barraSutilGlobal(paleta)` es el estilo global de la barra nativa para el `MuiCssBaseline` de un
  tema (el de Qillqa y el de la cáscara mínima, que no tenía ninguno): la oculta sin ratón ni panel táctil
  (`any-pointer: fine`) o a 900 px o menos, ya no con `pointer: coarse`, que se cumple en una laptop táctil.
  `useAltoHastaAbajo` mide el alto que queda hasta el pie de la ventana, para que una vista de columnas ocupe justo la
  ventana y el pie de su barra se vea.
- **`Cifra`, `Segmentado`, `Buscador`, `Vacio` e `Iniciales`** (web, `@qillqa/tiqsi/estilo`, 2026-11-08): las piezas del rediseño de
  la Mesa de Partes pasan a ser de todos los módulos: la cifra que se toca para filtrar o ir a su lista (con su línea tenue), el
  selector de dos a seis opciones (se desliza en el celular), el campo de búsqueda redondeado con su lupa, el estado vacío y la
  inicial de un nombre. Reemplazan a las filas de pastillas y a las cajas de indicadores; la lupa es un `<svg>` propio, como el
  ícono de «Actualizar».
- **Gráficos y listas que siguen al tema** (web, 2026-11-08): `GraficoBarras` y `GraficoTemporal` toman el texto, las barras (el acento) y el fondo del PNG de la paleta del anfitrión, así se leen en claro y en oscuro; la etiqueta larga lleva su texto entero en un `title`. Los grupos de `ListaCatalogo` ya no salen en mayúsculas sostenidas.
- **El contrato y el motor de los consolidados** (`tiqsi/consolidados.py`, 2026-11-08): `Campo` y `Fuente` (lo que un módulo
  declara en su capacidad con `fuentes()` y entrega con `consolidado(clave, filtros)`) y la lógica pura de filtrar (diez
  operadores), ordenar, agrupar (conteo, suma, promedio y faltantes; fechas por día, mes, trimestre o año), cruzar, los
  indicadores con faltantes y procedencias, `ejecutar` una configuración, `validar`, `fuentes_con` y `sugerir`
  (determinista). Lo usa el anfitrión de Qillqa; ningún módulo importa a otro.
- **`ListaCatalogo`** (web, `catalogo.tsx`, 2026-11-08; Edison: «es muy abrumador»): la forma común de ofrecer muchas cosas
  entre las que elegir: lista por grupos con su cuenta, buscador cuando hay más de ocho, cada fila con nombre, descripción y
  dato a la derecha. Reemplaza a las nubes de pastillas.
- **`GraficoBarras`, `GraficoTemporal` y `AccionesGrafico`** (web, `grafico.tsx`, 2026-11-08): barras y series en el tiempo en
  SVG, con descarga PNG/SVG y copia de la imagen al portapapeles; antes el de barras vivía en la analítica de la Mesa de Partes.
- **`MenuTabla` y las funciones de tabla** (web, 2026-11-07): copiar una tabla con columnas (HTML + TSV), en Markdown, o
  descargarla en CSV, Markdown o Excel (el anfitrión la arma en `POST /api/exportar/tabla`).


### Cambiado

- **`PropsMarco.trasTitulo`** (2026-10-28): lo que va junto al título, en su misma línea (Gestión documental pone allí
  el anterior y el siguiente de la bandeja). Opcional: el anfitrión que no lo admita lo omite; el `Marco` mínimo lo pinta
  tras el título.
- **`SiempreOscuro`** (`@qillqa/tiqsi/estilo`, 2026-10-27, Edison: «la mediateca y kit de transmisiones por defecto
  deben ser modo oscuro, incluso cuando los demás estén en modo claro»): pinta su contenido con el tema oscuro del
  anfitrión (`AnfitrionWeb.temaOscuro`, o uno neutro con la paleta oscura) y su fondo; los diálogos que se abren desde
  dentro también salen oscuros. `usarPaleta()` da la paleta de la parte que se pinta (la oscura dentro de
  `SiempreOscuro`) y `paletaOscura()`, la del anfitrión; `PALETA` sigue siendo la del modo de la página. `PropsMarco`
  admite `oscuro` (la pantalla entera, barras incluidas); la cáscara mínima también lo respeta.

- **El tema para las páginas en marco** (2026-10-27, Prensa en Qillqa): `AnfitrionWeb` admite `paletaOscura` y
  `fuente`, y `activarAnfitrionWeb` publica `window.tiqsiTema` (`TemaParaMarcos`: modo, paleta, paleta oscura, letra
  y aviso breve) para que una página de HTML suelto del mismo origen (los editores de Prensa) se pinte con el tema del
  anfitrión. Sin paleta oscura, la del modo si es oscuro o `PALETA_NEUTRA_OSCURA` (nueva, en `minimo.tsx`).

### Añadido

- **El exportador de demos y lo de terceros** (2026-10-21, para la demo de Qillqa): `TERCEROS` en `demo.conf` (globs)
  marca las bibliotecas incluidas tal cual: en ellas no cuentan los correos, IP ni teléfonos de sus autores; lo privado y
  los tokens sí. Prueba en `tests/test_demo.py`.
- **Cáscara mínima con varios módulos** (2026-10-21, para Qillqasqa Q6b-4): `CascaronMinimo` acepta `modulos` (y su
  `nombre`) además de `modulo`: los monta todos, cada uno en su ruta y con sus pantallas, con una barra para pasar de
  uno a otro siempre visible (cada página trae sus propias pestañas); lo que no casa con ninguna ruta abre el primero.
  Con un solo módulo, igual que antes. `anfitrionMinimo(nombre, menu, secciones)`.
- **Tiqsi web, el lenguaje visual común** (2026-10-21, para Qillqasqa Q6b-2c): `@qillqa/tiqsi/estilo`, una entrada aparte
  (el contrato no arrastra MUI al arranque del anfitrión) con las piezas puras que todos dibujan igual, con o sin
  anfitrión: `Titulo` (tres niveles), `Bloque`, `EstadoPieza`, `BotonActualizar`, `HojaInferior` (con `PAPEL_HOJA`,
  `Asa` y `Circulo`) y `pdfEnLinea`. Venían de Qillqa, que ahora las reexporta. Solo usa las piezas básicas de MUI: el
  servidor de desarrollo del anfitrión no preempaqueta lo que importa un paquete enlazado (y no vigila sus cambios:
  tras editar Tiqsi web, reiniciar el `vite` del anfitrión).
- **Tiqsi web, el marco y el visor de un módulo con documento** (2026-10-21, para Qillqasqa Q6b-2b): `PropsMarco` suma
  `acciones` y `accionesFijas` (los botones de la página junto al título, que la cáscara mínima pinta en su cabecera),
  `equipo` (la presencia, si el anfitrión la tiene) y `sinReservaFlotante`; `PropsVisorPdf`, `cargando` y la lista del
  visor completo (`archivos`, `claveInicial`, tipo `ArchivoVisor`); `PropsElegirEntrada.alWord`, la modalidad «Formato
  Word». Todo opcional: los módulos que ya los usaban no cambian.
- **El exportador de demos común** (2026-10-21, `tiqsi/demo.py`): venía de Qillqa (`scripts/exportar_demo.py`), que ahora
  es su receta. Arma el árbol desde un commit (o la copia de trabajo), quita lo excluido, pone lo propio de la demo,
  aplica las sustituciones genéricas y las del mapa privado, corre los ganchos del proyecto, escanea (un hallazgo y no
  sale nada; los términos privados nunca se imprimen), compromete en una rama huérfana y, al publicar, re-escanea,
  exige que no comparta historia con main e instala la guarda pre-push. Pruebas en `tests/test_demo.py` (repositorio
  y remoto temporales).
- **`Superficie`, la capacidad con lista explícita** (2026-10-21, para Qillqasqa Q3): `tiqsi.Superficie(nombre,
  funciones, donde)` ofrece solo las funciones declaradas, cada una resuelta al usarla (una prueba con monkeypatch ve
  la de hoy); lo demás da AttributeError con el nombre de la capacidad y dónde vive. Venía de Qillqa
  (`servicios/contratos_plataforma.py`), que ahora la toma de aquí: así un módulo ofrece su contrato sin importar al
  anfitrión. Prueba en `tests/test_contrato.py`.
- **Cáscara mínima: el contenido es una columna** (2026-10-20, para el Observatorio, Qhawana Q2): el `main` del marco
  mínimo es una columna flexible, como el de Qillqa; una pantalla con `flex: 1` (el marco del Observatorio) llena la
  ventana en lugar de quedar con el alto de su contenido.
- **Tiqsi web, pantallas públicas** (2026-10-20, para la Mesa de Partes, Punku P4): `ModuloWeb.publicas` declara las
  pantallas sin sesión ni marco (la mesa de partes virtual: quien envía no tiene cuenta); el anfitrión las monta fuera
  del inicio de sesión y la cáscara mínima, antes de pedir entrar. `PropsVisorPdf.vacio`: lo que se muestra si no hay
  PDF.
- **Nombres y páginas de archivo comunes** (2026-10-20, para la Mesa de Partes, Punku P1c): `tiqsi.nombres` suma
  `unico_en` (el mismo nombre si está libre; si no, «…-2», «…-3») y `LIMITE` (100, el largo máximo con la
  extensión), y `tiqsi.pdf.contar_paginas` (con `pdfinfo` o, sin él, por el árbol de páginas; None antes que un
  número incorrecto). Venían de Qillqa (`servicios/nombres.py`, `servicios/pdf.py`), que ahora los toma de aquí: una
  sola convención. Pruebas en `tests/test_archivos.py`.
- **Tiqsi web, piezas del anfitrión** (2026-10-20, para el chat, Rimay R4): `AnfitrionWeb.piezas` y `<Pieza pieza=…
  respaldo=… />` (lo que se pinta mientras llega y si el anfitrión no la tiene) con `hayPieza(nombre)`: el avatar con
  foto, la invitación a los avisos push o los diálogos de otro módulo (Tareas y Agenda) llegan por nombre, y solo el
  módulo no los ofrece. El marco acepta `sinBarraInferior` (una conversación a pantalla completa en el celular).
- **Separar una tabla que se apunta a sí misma** (2026-10-20, Rimay R3): `tiqsi.sql.separar` copia en orden de clave
  primaria y, si la tabla tiene una clave foránea hacia sí misma (`canales.padre_id`, `mensajes.padre_id`), esas
  columnas entran vacías y se ponen al final: antes, una fila hija que llegaba antes que su padre rompía la copia.
- **«identidad.v1».de_ficha** en el anfitrión mínimo (2026-10-20, Rimay R3): la cuenta de una ficha de sesión sin
  cabeceras (un WebSocket la manda en la dirección); None si no vale.
- **Difusión en vivo** (2026-10-20, para el chat, Rimay R2): `tiqsi.en_vivo` (venía de Qillqa, `servicios/difusor.py`):
  cada pestaña conectada a un WebSocket se suscribe con su cuenta y recibe lo que se publica para ella; sabe qué
  conversación mira y si la aplicación está a la vista (para decidir entre sonido y aviso push). En el proceso, sin
  colas externas; lo comparten todos los módulos. Pruebas en `tests/test_en_vivo.py`.
- **Tiqsi web, tercera pieza** (2026-10-20, para Tareas y Agenda): `avisar` y `pedirTexto` (como `confirmar`),
  `modo()` (claro u oscuro, para los colores propios de un módulo), `esSinServidor` (venía de Qillqa) y los
  **servicios** del anfitrión por nombre, como las capacidades del backend: `servicio('personas.buscar')` devuelve la
  función o `undefined`, y el módulo ofrece esa ayuda solo si está. La cáscara mínima atiende avisos y textos, y sin
  opciones de página muestra el **menú del módulo** de su manifiesto (lo de administración, solo al administrador);
  su paleta neutra suma `bordeFuerte`, `dorado`, `enRevision`, `exitoFondo` y `velo`.
- **Tiqsi web, segunda pieza** (2026-10-20, para Rendición de cuentas): `ErrorApi` (la misma clase en todo anfitrión),
  subir y descargar archivos, `Marco` con título, «atrás» y opciones de página, `BarraModulo`, `BotonAyuda`, `VisorPdf`
  y los opcionales `MapaLocal`, `ElegirEntrada` y `avisarRelaciones` (con `hay()`); el manifiesto web declara sus
  `pantallas` (el detalle «/rendiciones/:id»). La cáscara mínima los atiende todos, con un tema neutro, una barra que
  no se parte en el celular y sus otras pantallas; el anfitrión mínimo devuelve la página en un enlace directo.
- **La base propia de un módulo** (2026-10-20): `tiqsi.sql.crear_base_si_falta` (venía de la Mediateca) y
  `tiqsi.sql.separar` (sus tablas de la base del anfitrión a la suya: simula, copia con sus ids y secuencias,
  verifica filas y huella por tabla; nunca toca el origen ni mezcla con un destino con datos). Pruebas en
  `tests/test_sql.py`. El anfitrión mínimo da también `cuenta` y `cuentas` en «identidad.v1» (la ficha de Qillqa)
  y las cuentas guardan `nombres` y `dni`.
- **Nombres de archivo** (2026-10-20): `tiqsi.nombres.sanear`, la convención de toda la plataforma, que venía de
  Qillqa (`servicios/nombres.py` la reexporta): los módulos aislados (Rendición) nombran sus archivos igual sin
  importar a Qillqa.
- **Bandeja de salida durable** (2026-10-20): `tiqsi.bandeja` (`Bandeja`, `BandejaEnMemoria`, `Repartidor`) y
  `tiqsi.bandeja_sql` (una tabla en la base del módulo; el evento entra en la misma transacción que el cambio). El
  manifiesto declara `bandeja=` y el anfitrión la reparte al bus en `arrancar()`. Entrega «al menos una vez»:
  `Evento.id` estable («modulo:n») para que el manejador no repita; `Bus.entregar` devuelve los fallos y el
  repartidor reintenta hasta `max_intentos`. Pruebas en `tests/test_bandeja.py`.
- **Contrato 0.1** (2026-10-20, fase 10.2 de la plataforma Qillqa): manifiesto, capacidades, bus de eventos en
  proceso, referencias «modulo:tipo:id», anfitrión que valida, conecta, monta en orden y arranca tareas, y
  compatibilidad de versiones. Pruebas en `tests/test_contrato.py`.
- **El módulo pide al anfitrión activo** (2026-10-20): `Anfitrion.activar()` y `tiqsi.modulo` (`capacidad`, `opcional`,
  `hay`, `publicar`, `resolver`): un módulo usa capacidades, eventos y referencias sin importar a quien las ofrece.
- **Puertos de identidad y kit web** (2026-10-20): `tiqsi.puertos` (marcadores `usuario_actual` y `solo_administrador`
  que el anfitrión conecta con `dependencias=`; sin anfitrión, 503) y `tiqsi.web.enviar_archivo` (caché `private,
  no-cache`, 304 y tramos 206), que venía de Qillqa.
- **Anfitrión mínimo** (2026-10-20): `tiqsi.minimo.crear_app` monta un módulo solo, con cuentas locales (scrypt, archivo
  600), inicio de sesión en `/api/auth/login` (fichas HMAC), la identidad conectada a los marcadores y «identidad.v1»;
  `python -m tiqsi.minimo cuenta` crea cuentas.
- **Tiqsi web** (2026-10-20): el paquete `@qillqa/tiqsi` (`web/`): el contrato `AnfitrionWeb` y los marcadores que usa la
  web de un módulo (`api`, `token`, `rol`, `cerrarSesion`, `confirmar`, `Marco`, `EstadoVacio`, `PALETA`, almacén local),
  `definirModuloWeb`, y la cáscara mínima (`@qillqa/tiqsi/minimo`: inicio de sesión, marco sencillo, paleta neutra);
  `crear_app(web=…)` sirve la página del módulo.
- **El menú desde el manifiesto web** (2026-10-20): `ModuloWeb` suma su entrada de menú (`corto`, `icono`, `descripcion`,
  `opciones`, `roles`, `soloAdmin`) y cambia `Pantalla` por `cargar` (cada anfitrión envuelve la carga a su manera).
