"""tiqsi/consolidados.py — el CONTRATO de los consolidados y su motor puro (2026-11-08).

Un consolidado recupera, filtra, agrupa, cruza y presenta la información que los módulos ya sistematizaron (recibidos,
fichas de caso, documentos propios, actividades de la Semana, proyectos de ley, normas) como tabla, grupos, cruce de dos
dimensiones, indicadores o informe. Como el catálogo de prompts, nadie importa a nadie: cada módulo DECLARA sus fuentes
en su capacidad y el anfitrión las reúne.

Lo que una capacidad ofrece para entrar al motor (las dos funciones son opcionales; sin ellas, el módulo no aporta):

    async def fuentes() -> list[dict]                       # [Fuente.como_dict()]: qué registros tiene y con qué campos
    async def consolidado(clave: str, filtros: list[dict]) -> list[dict]   # las filas de esa fuente (dicts con los campos)
    async def agregar(clave: str, texto: str, confirmar: bool, extra: dict, usuario_id: int | None) -> dict   # opcional
        # resuelve el código que la persona escribió para AGREGAR un registro a mano (una fuente con `agregar`):
        # {"estado": "listo", "id": "12", "mensaje": …} · {"estado": "confirmar", "mensaje": …, "pedir": [{clave, etiqueta, valor}]}
        # (falta que la persona confirme o complete algo; se vuelve a llamar con confirmar=True y `extra`) · {"estado": "error", "mensaje": …}

Convenciones de una FILA: un dict con las claves de sus campos y, además, `_id` (el identificador del registro),
`_procedencia` (de dónde sale: «ficha de caso 12», «consulta del MEF 2026-11-07», «documento propio OF-0123») y
`_enlace` (la ruta web donde se abre). Un campo que falta vale None y el motor lo cuenta como FALTANTE: nunca se rellena.
Los `filtros` que recibe el módulo son los mismos que aplica el motor (el módulo puede usarlos para leer menos, pero el
motor los vuelve a aplicar: debe devolver un superconjunto).

Una CONFIGURACIÓN (lo que se guarda con nombre y se vuelve a ejecutar con datos frescos):

    {"fuente": "casos", "columnas": ["clave", "titulo", "distrito"], "filtros": [{"campo": "tipo", "op": "igual", "valor": "proyecto_inversion"}],
     "orden": [{"campo": "distrito"}], "agrupar": {"campo": "distrito", "sumar": ["monto_despacho"]},
     "cruce": {"filas": "provincia", "columnas": "estado"}, "limite": 500,
     "agregados": ["12"], "orden_manual": ["7", "12", "3"],
     "facetas": {"estado": {"valores": ["Activo"]}, "pim": {"min": 0}}, "facetas_universo": false}

`agregados`: los `_id` de las filas agregadas A MANO, que se ven aunque no cumplan los filtros (el anfitrión, si hay
agregados, pide al módulo sus filas sin filtrar). `orden_manual`: los `_id` en el orden que la persona les dio; se reparten
los puestos que esas filas ocupan en el orden automático (`con_orden_manual`). `facetas`: lo elegido en el panel común
de filtros (tiqsi/facetas.py), que se aplica después de los `filtros` fijos; el resultado trae las `facetas` de las
columnas que se muestran y sus `conteos`. El `cruce` puede `sumar` un campo numérico.

Todo aquí es puro y sin dependencias (tests/test_consolidados.py); lo que lee una base vive en cada módulo.
"""
from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import Any, Iterable

TIPOS = ("texto", "numero", "monto", "fecha", "lista", "booleano", "usuario")
OPERADORES = ("igual", "distinto", "contiene", "no_contiene", "en", "mayor_igual", "menor_igual", "entre", "vacio", "no_vacio", "ultimo")
ETIQUETA_OPERADOR = {"igual": "es", "distinto": "no es", "contiene": "contiene", "no_contiene": "no contiene", "en": "es uno de",
                     "mayor_igual": "desde", "menor_igual": "hasta", "entre": "entre", "vacio": "sin dato", "no_vacio": "con dato",
                     "ultimo": "es el último disponible"}
# Los operadores que miran el CONJUNTO de filas y no cada una (2026-11-19): «el último periodo disponible» de cada serie.
# `cumple` los deja pasar (un módulo que lee menos con los filtros no recorta por ellos); `filtrar` los aplica al final.
DE_CONJUNTO = ("ultimo",)
# Las operaciones de una columna calculada del cruce (2026-11-19): a − b, a + b, a ÷ b y la variación de a respecto de b en %.
OPERACIONES = {"resta": "a − b", "suma": "a + b", "cociente": "a ÷ b", "variacion": "variación % de a respecto de b"}
GRANULARIDADES = ("", "dia", "mes", "trimestre", "anio")
SIN_DATO = "(sin dato)"
CLAVES_INTERNAS = ("_id", "_procedencia", "_enlace")
LIMITE_FILAS = 5000


@dataclass(frozen=True)
class Campo:
    """Un campo de una fuente: su clave en la fila, su etiqueta para la persona y su tipo (cómo se filtra, ordena y suma)."""

    clave: str
    etiqueta: str
    tipo: str = "texto"
    filtrable: bool = True
    agrupable: bool = True
    descripcion: str = ""
    # De dónde sale el dato por definición (la ficha, el documento, el análisis, la consulta del MEF…).
    procedencia: str = ""
    # Un monto que vale para un periodo (2026-11-11): la clave del campo que dice de qué periodo es (el PIM del año, de
    # `anio_fiscal`). Montos de periodos distintos no se suman: solo suman los del periodo más reciente de lo filtrado.
    periodo: str = ""
    # Dónde va en el panel de filtros (2026-11-12, Edison: «agruparse jerárquicamente según los lineamientos oficiales…
    # con los nombres oficiales estrictos»): el GRUPO (la pestaña de la ficha oficial, «Datos Generales») y la SECCIÓN dentro
    # de él («I. INSTITUCIONALIDAD»), tal como los escribe la fuente; el ORDEN de sus valores (el de la fuente: Activo,
    # Desactivado temporal…) y, en cascada, el campo PADRE (departamento → provincia). Vacíos: el motor decide por el tipo.
    grupo: str = ""
    seccion: str = ""
    orden: tuple[str, ...] = ()
    padre: str = ""
    # El nombre en el panel de filtros, si no es el de la columna (el oficial: «¿Tiene expediente técnico o documento
    # equivalente?» como filtro; «Expediente técnico registrado (MEF)» como columna). Vacío: la etiqueta.
    etiqueta_filtro: str = ""
    # Si la cifra se suma en los indicadores del consolidado (2026-11-18): una serie mezcla años, territorios o variables
    # y su suma no dice nada (`observatorio_series`). El cruce y la agrupación la siguen sumando celda por celda.
    sumable: bool = True
    # De dónde se ELIGEN sus valores (2026-11-19, Edison: «que los usuarios generen esas tablas de manera sencilla»): la
    # clave de otra fuente que es su catálogo (las 2000 variables del Observatorio, para la clave de una serie), qué campo
    # de ese catálogo es el valor, cuál el nombre que se lee y cuál agrupa la lista. La pantalla ofrece la lista con buscador
    # y escribe el filtro `en` con los valores elegidos (y sus nombres en `etiquetas`). Vacío: se escribe a mano.
    catalogo: str = ""
    catalogo_valor: str = "clave"
    catalogo_etiqueta: str = "nombre"
    catalogo_grupo: str = ""

    def como_dict(self) -> dict:
        return {"clave": self.clave, "etiqueta": self.etiqueta, "tipo": self.tipo, "filtrable": self.filtrable,
                "agrupable": self.agrupable, "descripcion": self.descripcion, "procedencia": self.procedencia,
                "periodo": self.periodo, "grupo": self.grupo, "seccion": self.seccion, "orden": list(self.orden),
                "padre": self.padre, "etiqueta_filtro": self.etiqueta_filtro, "sumable": self.sumable,
                "catalogo": self.catalogo, "catalogo_valor": self.catalogo_valor, "catalogo_etiqueta": self.catalogo_etiqueta,
                "catalogo_grupo": self.catalogo_grupo}


@dataclass(frozen=True)
class Fuente:
    """Una fuente de registros: la declara el módulo dueño. `enlaces`: qué campos son identificadores con que otra fuente
    habla del mismo asunto ({"cui": "cui", "entidad": "entidad"}): el expediente consolidado cruza por ellos, comparando
    su forma canónica (`comparable`: el proyecto de ley por `numero_pl`, lo demás sin tildes ni mayúsculas). `ruta`: la
    ruta web de una fila, con `{_id}` o cualquier campo entre llaves."""

    clave: str
    nombre: str
    modulo: str
    descripcion: str = ""
    campos: tuple[Campo, ...] = ()
    enlaces: dict[str, str] = field(default_factory=dict)
    objeto: str = "registro"
    ruta: str = ""
    # Las columnas que se muestran si la configuración no elige ninguna, y el orden por defecto.
    predeterminadas: tuple[str, ...] = ()
    orden: str = ""
    # Qué se escribe para AGREGAR a mano un registro que los filtros dejan fuera (2026-11-10; «con solo poner el código del
    # CUI se agrega a la tabla»): la etiqueta del código («CUI»). Vacío: la fuente no sabe agregar; si la da, su módulo
    # resuelve el código con `agregar(clave, texto, …)` de su capacidad.
    agregar: str = ""
    # EL CATÁLOGO DE FILTROS (2026-11-12, Edison: «uno solo, no dos lugares»): las claves de los campos que el panel de
    # filtros ofrece SIEMPRE, en este orden y con su grupo y sección, aunque la tabla no muestre esa columna (los demás
    # campos solo se ofrecen si se muestran). Vacío: solo los de las columnas, como antes.
    facetas: tuple[str, ...] = ()
    # LAS SERIES (2026-11-19): los campos que identifican una serie (la variable y el territorio) y el campo de su periodo.
    # Con ellos, el filtro «el último disponible» deja la cifra más reciente DE CADA SERIE (la anemia de 2025 y la pobreza
    # de 2024 en el mismo cuadro) y avanza solo cuando llega el año siguiente. Vacíos: el último de todo lo filtrado.
    series: tuple[str, ...] = ()
    periodo: str = ""

    def campo(self, clave: str) -> Campo | None:
        return next((c for c in self.campos if c.clave == clave), None)

    def errores(self) -> list[str]:
        e = []
        if not re.match(r"^[a-z][a-z0-9_]*$", self.clave):
            e.append(f"fuente «{self.clave}»: la clave va en minúsculas, dígitos y guion bajo")
        if not self.nombre.strip():
            e.append(f"fuente «{self.clave}»: falta el nombre")
        if not self.campos:
            e.append(f"fuente «{self.clave}»: sin campos")
        vistos: set[str] = set()
        for c in self.campos:
            if c.tipo not in TIPOS:
                e.append(f"fuente «{self.clave}», campo «{c.clave}»: tipo «{c.tipo}» desconocido")
            if c.clave in vistos or c.clave in CLAVES_INTERNAS:
                e.append(f"fuente «{self.clave}»: campo «{c.clave}» repetido o reservado")
            vistos.add(c.clave)
        for k in self.enlaces:
            if k not in vistos:
                e.append(f"fuente «{self.clave}»: el enlace «{k}» no es un campo")
        for k in self.predeterminadas:
            if k not in vistos:
                e.append(f"fuente «{self.clave}»: la columna predeterminada «{k}» no es un campo")
        for k in self.facetas:
            if k not in vistos:
                e.append(f"fuente «{self.clave}»: el filtro del catálogo «{k}» no es un campo")
        for c in self.campos:
            if c.padre and c.padre not in vistos:
                e.append(f"fuente «{self.clave}», campo «{c.clave}»: el padre «{c.padre}» no es un campo")
        for k in (*self.series, *([self.periodo] if self.periodo else [])):
            if k not in vistos:
                e.append(f"fuente «{self.clave}»: «{k}» de sus series no es un campo")
        return e

    def como_dict(self) -> dict:
        return {"clave": self.clave, "nombre": self.nombre, "modulo": self.modulo, "descripcion": self.descripcion,
                "campos": [c.como_dict() for c in self.campos], "enlaces": dict(self.enlaces), "objeto": self.objeto,
                "ruta": self.ruta, "predeterminadas": list(self.predeterminadas), "orden": self.orden, "agregar": self.agregar,
                "facetas": list(self.facetas), "series": list(self.series), "periodo": self.periodo}

    @staticmethod
    def desde_dict(d: dict) -> "Fuente":
        campos = tuple(Campo(**{k: (tuple(v or ()) if k == "orden" else v) for k, v in c.items() if k in Campo.__dataclass_fields__})
                       for c in d.get("campos") or [])
        return Fuente(clave=d["clave"], nombre=d.get("nombre", d["clave"]), modulo=d.get("modulo", ""), descripcion=d.get("descripcion", ""),
                      campos=campos, enlaces=dict(d.get("enlaces") or {}), objeto=d.get("objeto") or "registro", ruta=d.get("ruta") or "",
                      predeterminadas=tuple(d.get("predeterminadas") or ()), orden=d.get("orden") or "", agregar=d.get("agregar") or "",
                      facetas=tuple(d.get("facetas") or ()), series=tuple(d.get("series") or ()), periodo=d.get("periodo") or "")


# --- valores -----------------------------------------------------------------------------------------------------

_RE_NUM = re.compile(r"-?\d[\d.,\s]*")


def numero_de(v: Any) -> float | None:
    """Lo numérico de un valor, como escriba quien lo escribió (puro): 27165634.16 ← «S/ 27,165,634.16», «27.165.634,16»,
    «1 234», «35 %», 12. None si no hay número («sin dato», «", None)."""
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    m = _RE_NUM.search(str(v))
    if not m:
        return None
    t = m.group().replace(" ", "")
    if "," in t and "." in t:
        decimal = "," if t.rfind(",") > t.rfind(".") else "."
        t = t.replace("." if decimal == "," else ",", "").replace(",", ".")
    elif "," in t:
        partes = t.split(",")
        t = t.replace(",", ".") if len(partes) == 2 and len(partes[1]) in (1, 2) else t.replace(",", "")
    elif t.count(".") > 1:
        t = t.replace(".", "")
    elif "." in t and len(t.split(".")[1]) == 3 and len(t.split(".")[0]) <= 3:
        t = t.replace(".", "")   # «1.234» es mil doscientos treinta y cuatro en castellano
    try:
        return float(t)
    except ValueError:
        return None


def texto_de(v: Any) -> str:
    if v is None:
        return ""
    if isinstance(v, bool):
        return "Sí" if v else "No"
    if isinstance(v, (list, tuple, set)):
        return "; ".join(texto_de(x) for x in v if x not in (None, ""))
    if isinstance(v, dict):
        return "; ".join(f"{k}: {texto_de(x)}" for k, x in v.items())
    return str(v)


def vacio(v: Any) -> bool:
    return v is None or v == "" or (isinstance(v, (list, tuple, set, dict)) and not v)


def _plano(t: str) -> str:
    import unicodedata

    return unicodedata.normalize("NFKD", t.lower()).encode("ascii", "ignore").decode()


# --- identificadores comparables (2026-11-12) -----------------------------------------------------------------------
# Un mismo asunto se escribe distinto en cada módulo: el proyecto de ley 12345 del año 2024 es «12345/2024-CR» en
# Inteligencia Legislativa (como lo publica el Congreso), «01234/2024-CR» con ceros, «1234-2024» en la Mesa de Partes y
# «Proyecto de Ley N.º 12345/2024-CR» escrito a mano en Proyectos de ley. El expediente consolidado los compara por su
# forma canónica, no por el texto (auditoría de integraciones, pendiente 3).

_PL = re.compile(r"(\d{1,5})\s*[/\-]\s*(\d{4})")


def numero_pl(valor: Any) -> str:
    """La forma canónica de un número de proyecto de ley: «número-año» sin ceros a la izquierda («12345/2024-CR»,
    «012345/2024», «12345-2024» → «12345-2024»); vacío si no trae número y año (un número suelto no basta: se repite cada
    periodo). Puro."""
    m = _PL.search(texto_de(valor))
    return f"{int(m.group(1))}-{m.group(2)}" if m else ""


def comparable(identificador: str, valor: Any) -> str:
    """El valor de un identificador de `enlaces` tal como se compara entre fuentes: el proyecto de ley por `numero_pl`;
    lo demás, sin tildes ni mayúsculas (lo de siempre)."""
    if identificador == "pl":
        return numero_pl(valor)
    return _plano(texto_de(valor)).strip()


def valores_de(v: Any) -> list[Any]:
    """Los valores con que una fila cuenta en una dimensión: cada elemento de una lista, o el valor mismo."""
    if isinstance(v, (list, tuple, set)):
        return [x for x in v if not vacio(x)] or [None]
    return [v]


def granular(valor: Any, granularidad: str) -> str:
    """Una fecha ISO (o una cadena que empieza por una) al periodo que pide la granularidad (puro)."""
    t = texto_de(valor)[:10]
    if not re.match(r"^\d{4}-\d{2}", t):
        return t
    if granularidad == "anio":
        return t[:4]
    if granularidad == "mes":
        return t[:7]
    if granularidad == "trimestre":
        return f"{t[:4]}-T{(int(t[5:7]) - 1) // 3 + 1}"
    return t


def normalizar(fila: dict, campo: Campo | None) -> Any:
    """El valor de una fila como lo entrega el motor: números y montos como número (o None), listas unidas, lo demás tal
    cual. Lo que falta sigue siendo None."""
    v = fila.get(campo.clave) if campo else None
    if vacio(v):
        return None
    if campo and campo.tipo in ("numero", "monto"):
        return numero_de(v)
    if campo and campo.tipo == "lista":
        return texto_de(v)
    if campo and campo.tipo == "booleano":
        return bool(v)
    return v


# --- filtros -----------------------------------------------------------------------------------------------------


def cumple(fila: dict, filtro: dict, campo: Campo | None) -> bool:
    """¿La fila pasa el filtro? Un filtro mal formado o sobre un campo desconocido NO filtra (vale True): el motor avisa
    aparte con `validar`."""
    op, clave = filtro.get("op") or "igual", filtro.get("campo") or ""
    if op not in OPERADORES or not clave or op in DE_CONJUNTO:
        return True
    v = fila.get(clave)
    # El filtro del expediente (`filtro_de_enlace`): por la forma comparable del identificador, no por el texto.
    ident = filtro.get("identificador")
    if ident and op == "igual":
        quiere = comparable(ident, filtro.get("valor"))
        return bool(quiere) and any(comparable(ident, x) == quiere for x in valores_de(v))
    if op == "vacio":
        return vacio(v)
    if op == "no_vacio":
        return not vacio(v)
    esperado = filtro.get("valor")
    tipo = campo.tipo if campo else "texto"
    if op in ("mayor_igual", "menor_igual", "entre"):
        if tipo in ("numero", "monto"):
            n = numero_de(v)
            if n is None:
                return False
            if op == "entre":
                a, b = (esperado or [None, None])[:2] if isinstance(esperado, (list, tuple)) else (None, None)
                return (numero_de(a) is None or n >= numero_de(a)) and (numero_de(b) is None or n <= numero_de(b))
            lim = numero_de(esperado)
            return lim is None or (n >= lim if op == "mayor_igual" else n <= lim)
        t = texto_de(v)[:10]
        if not t:
            return False
        if op == "entre":
            a, b = (list(esperado) + ["", ""])[:2] if isinstance(esperado, (list, tuple)) else ("", "")
            return (not a or t >= str(a)[:10]) and (not b or t <= str(b)[:10])
        lim = str(esperado or "")[:10]
        return not lim or (t >= lim if op == "mayor_igual" else t <= lim)
    textos = [_plano(texto_de(x)) for x in valores_de(v)]
    if op == "en":
        quiere = {_plano(texto_de(x)).strip() for x in (esperado if isinstance(esperado, (list, tuple)) else str(esperado or "").split(","))} - {""}
        return any(t in quiere for t in textos)
    quiere = _plano(texto_de(esperado))
    if op == "igual":
        return quiere in textos if tipo != "booleano" else (bool(v) == (quiere in ("si", "sí", "true", "1", "verdadero")))
    if op == "distinto":
        return quiere not in textos
    if op == "contiene":
        return any(quiere in t for t in textos)
    if op == "no_contiene":
        return not any(quiere in t for t in textos)
    return True


def filtrar(filas: Iterable[dict], filtros: list[dict], fuente: Fuente | None = None) -> list[dict]:
    filtros = [f for f in (filtros or []) if f.get("campo")]
    if not filtros:
        return list(filas)
    # Un filtro por un campo que la fuente no declara no recorta nada (`validar` lo avisa): nunca una tabla vacía por una errata.
    if fuente is not None:
        filtros = [f for f in filtros if fuente.campo(f["campo"]) is not None]
    campos = {f["campo"]: (fuente.campo(f["campo"]) if fuente else None) for f in filtros}
    salida = [x for x in filas if all(cumple(x, f, campos[f["campo"]]) for f in filtros)]
    for f in filtros:
        if (f.get("op") or "") == "ultimo":
            salida = ultimos(salida, f["campo"], campos[f["campo"]], fuente.series if fuente else ())
    return salida


def _orden_de_periodo(v: Any, campo: Campo | None) -> tuple:
    """Con qué se compara un periodo para saber cuál es el último: el número si el campo es numérico; si no, el texto («2025»,
    «2025-11», «2025-T3», que ordenan bien como texto)."""
    if campo is not None and campo.tipo in ("numero", "monto"):
        n = numero_de(v)
        return (0, n or 0.0, "") if n is not None else (-1, 0.0, "")
    t = texto_de(v).strip()
    return (0, 0.0, t) if t else (-1, 0.0, "")


def ultimos(filas: list[dict], clave: str, campo: Campo | None = None, series: Iterable[str] = ()) -> list[dict]:
    """Las filas del periodo más reciente (`clave`) de cada serie (puro, 2026-11-19): la serie la dicen los campos `series`
    de la fuente (la variable y el territorio); sin ellos, el más reciente de todo. Lo que no tiene periodo queda fuera."""
    series = [s for s in series if s != clave]
    llave = lambda f: tuple(texto_de(f.get(s)) for s in series)  # noqa: E731
    mejor: dict[tuple, tuple] = {}
    for f in filas:
        p = _orden_de_periodo(f.get(clave), campo)
        if p[0] < 0:
            continue
        k = llave(f)
        if k not in mejor or p > mejor[k]:
            mejor[k] = p
    return [f for f in filas if (p := _orden_de_periodo(f.get(clave), campo))[0] >= 0 and mejor.get(llave(f)) == p]


def describir_filtros(filtros: list[dict], fuente: Fuente | None = None) -> str:
    """Los filtros en una línea para la persona (la nota de la exportación): «Tipo es Proyecto de inversión · Distrito contiene Tambo»."""
    partes = []
    for f in filtros or []:
        if not f.get("campo"):
            continue
        c = fuente.campo(f["campo"]) if fuente else None
        et = c.etiqueta if c else f["campo"]
        op = ETIQUETA_OPERADOR.get(f.get("op") or "igual", f.get("op") or "")
        valor = f.get("valor")
        if f.get("op") == "ultimo":
            partes.append(f"{et}: {'el último disponible de cada serie' if fuente is not None and fuente.series else 'el último disponible'}")
        elif f.get("op") in ("vacio", "no_vacio"):
            partes.append(f"{et} {op}")
        elif isinstance(f.get("etiquetas"), (list, tuple)) and f.get("etiquetas"):
            # Lo elegido de un catálogo se describe por sus nombres, no por sus claves (v42a277cbf0), con el nombre del filtro.
            partes.append(f"{(c.etiqueta_filtro if c and c.etiqueta_filtro else et)} {op} {'; '.join(texto_de(x) for x in f['etiquetas'])}")
        elif f.get("op") == "entre" and isinstance(valor, (list, tuple)):
            partes.append(f"{et} entre {texto_de(valor[0]) if len(valor) > 0 else ''} y {texto_de(valor[1]) if len(valor) > 1 else ''}")
        else:
            partes.append(f"{et} {op} {texto_de(valor)}")
    return " · ".join(partes)


# --- orden, grupos, cruce, indicadores --------------------------------------------------------------------------


def ordenar(filas: list[dict], orden: list[dict], fuente: Fuente | None = None) -> list[dict]:
    """Varias claves, cada una ascendente o `descendente`; los números por su valor; lo vacío al final (puro, estable)."""
    salida = list(filas)
    for o in reversed([o for o in (orden or []) if o.get("campo")]):
        campo = fuente.campo(o["campo"]) if fuente else None
        numerico = campo is not None and campo.tipo in ("numero", "monto")

        def llave(f, c=o["campo"], n=numerico):
            v = f.get(c)
            if vacio(v):
                return (1, 0, "")
            if n:
                x = numero_de(v)
                return (1, 0, "") if x is None else (0, x, "")
            return (0, 0, _plano(texto_de(v)))

        salida.sort(key=llave, reverse=bool(o.get("descendente")))
        if o.get("descendente"):   # lo vacío sigue al final también en descendente
            salida = [f for f in salida if not vacio(f.get(o["campo"]))] + [f for f in salida if vacio(f.get(o["campo"]))]
    return salida


def periodo_vigente(filas: Iterable[dict], campo: Campo | None) -> str:
    """El periodo más reciente entre las filas que tienen el monto (puro): «2026». Vacío si el campo no declara periodo o
    ninguna fila lo trae."""
    if campo is None or not campo.periodo:
        return ""
    vistos = [numero_de(f.get(campo.periodo)) for f in filas if numero_de(f.get(campo.clave)) is not None]
    vistos = [p for p in vistos if p is not None]
    return f"{max(vistos):g}" if vistos else ""


def sumable(fila: dict, campo: Campo | None, clave: str, vigente: str) -> float | None:
    """El monto de la fila si se puede sumar (puro): un campo con periodo solo suma en el periodo vigente; los de otro
    periodo, o sin periodo, no se suman (no es lo mismo el PIM de 2019 que el de 2026)."""
    n = numero_de(fila.get(clave))
    if n is None or campo is None or not campo.periodo:
        return n
    p = numero_de(fila.get(campo.periodo))
    return n if p is not None and vigente and f"{p:g}" == vigente else None


def periodos_de(filas: list[dict], fuente: Fuente | None, claves: Iterable[str]) -> dict[str, str]:
    """{clave: periodo vigente} de los montos con periodo (puro)."""
    salida = {}
    for k in claves:
        c = fuente.campo(k) if fuente and k else None
        v = periodo_vigente(filas, c)
        if v:
            salida[k] = v
    return salida


def agrupar(filas: list[dict], campo: str, fuente: Fuente | None = None, granularidad: str = "", sumar: Iterable[str] = (),
            limite: int = 0) -> list[dict]:
    """[{valor, etiqueta, total, sumas, promedios, faltantes}]: cuántas filas hay por cada valor de `campo` (una fila con varios
    valores cuenta en cada uno; lo vacío, en «(sin dato)») y la suma de los campos numéricos pedidos. Las fechas en orden de
    calendario, por la granularidad; lo demás, de mayor a menor (puro)."""
    c = fuente.campo(campo) if fuente else None
    es_fecha = c is not None and c.tipo == "fecha"
    sumar = list(sumar)
    de_suma = {s: (fuente.campo(s) if fuente else None) for s in sumar}
    vigente = periodos_de(filas, fuente, sumar)
    cuenta: Counter = Counter()
    sumas: dict[str, Counter] = {s: Counter() for s in sumar}
    con_dato: dict[str, Counter] = {s: Counter() for s in sumar}
    for f in filas:
        for v in valores_de(f.get(campo)):
            k = SIN_DATO if vacio(v) else (granular(v, granularidad) if es_fecha else texto_de(v))
            cuenta[k] += 1
            for s in sumar:
                n = sumable(f, de_suma[s], s, vigente.get(s, ""))
                if n is not None:
                    sumas[s][k] += n
                    con_dato[s][k] += 1
    items = sorted(cuenta.items(), key=lambda kv: (kv[0] == SIN_DATO, kv[0])) if es_fecha else cuenta.most_common()
    if limite and len(items) > limite:
        items = items[:limite]
    # `sumas` y `promedios` solo cuentan las filas CON dato; `faltantes` dice cuántas no lo tenían (nada se estima).
    return [{"valor": k, "etiqueta": k, "total": n, "sumas": {s: round(sumas[s][k], 2) for s in sumar},
             "promedios": {s: (round(sumas[s][k] / con_dato[s][k], 2) if con_dato[s][k] else None) for s in sumar},
             "faltantes": {s: n - con_dato[s][k] for s in sumar}} for k, n in items]


def cruzar(filas: list[dict], filas_por: str, columnas_por: str, fuente: Fuente | None = None, limite: int = 25,
           granularidad: str = "", sumar: str = "", limite_filas: int | None = None) -> dict:
    """La tabla dinámica de dos dimensiones (puro): {filas: [{valor}], columnas: [{valor}], celdas: {a: {b: n}},
    totales_filas, totales_columnas}. Con `sumar` (un campo numérico; 2026-11-10, fase 3 del plan de los filtros: «un cruce
    que suma»), además la SUMA de ese campo en cada celda: {sumar, sumas: {a: {b: x}}, totales_sumas_filas,
    totales_sumas_columnas, suma_total, sin_dato}; solo suman las filas con dato y `sin_dato` dice cuántas no lo tenían."""
    def llave(f, d):
        c = fuente.campo(d) if fuente else None
        return [SIN_DATO if vacio(v) else (granular(v, granularidad) if c and c.tipo == "fecha" else texto_de(v)) for v in valores_de(f.get(d))]

    celdas: dict = defaultdict(Counter)
    totf, totc = Counter(), Counter()
    sumas: dict = defaultdict(Counter)
    sumf, sumc = Counter(), Counter()
    sin_dato = 0
    campo_suma = fuente.campo(sumar) if fuente and sumar else None
    vigente = periodo_vigente(filas, campo_suma)
    for f in filas:
        n = sumable(f, campo_suma, sumar, vigente) if sumar else None
        if sumar and n is None:
            sin_dato += 1
        for a in llave(f, filas_por):
            for b in llave(f, columnas_por):
                celdas[a][b] += 1
                totf[a] += 1
                totc[b] += 1
                if n is not None:
                    sumas[a][b] += n
                    sumf[a] += n
                    sumc[b] += n

    def orden(dim, tot):
        return _ordenadas(dim, tot, limite)

    def _ordenadas(dim, tot, n):
        c = fuente.campo(dim) if fuente else None
        if c is not None and c.tipo == "fecha":
            return sorted(tot)
        return [k for k, _ in tot.most_common(n)]

    # `limite_filas` (2026-11-19): cuántas filas, si no son las mismas que columnas (un cruce que se ordena por una columna
    # trae todas sus filas y las recorta después de ordenar, `presentar_cruce`).
    of = orden(filas_por, totf) if limite_filas is None else _ordenadas(filas_por, totf, limite_filas)
    oc = orden(columnas_por, totc)
    salida = {"filas": [{"valor": k} for k in of], "columnas": [{"valor": k} for k in oc],
              "celdas": {a: {b: celdas[a][b] for b in oc if celdas[a][b]} for a in of},
              "totales_filas": {k: totf[k] for k in of}, "totales_columnas": {k: totc[k] for k in oc}}
    if sumar:
        salida.update({"sumar": sumar, "sumas": {a: {b: round(sumas[a][b], 2) for b in oc if celdas[a][b]} for a in of},
                       "totales_sumas_filas": {k: round(sumf[k], 2) for k in of}, "totales_sumas_columnas": {k: round(sumc[k], 2) for k in oc},
                       "suma_total": round(sum(n for n in (sumable(f, campo_suma, sumar, vigente) for f in filas) if n is not None), 2),
                       "sin_dato": sin_dato, "periodo": vigente})
    return salida


def calcular(op: str, a: float | None, b: float | None) -> float | None:
    """Una columna calculada del cruce, celda por celda (puro): sin uno de sus dos datos, o dividiendo entre cero, no hay
    cifra (nada se estima)."""
    if a is None or b is None or op not in OPERACIONES:
        return None
    if op == "resta":
        return round(a - b, 4)
    if op == "suma":
        return round(a + b, 4)
    if b == 0:
        return None
    return round(a / b, 4) if op == "cociente" else round((a - b) / b * 100, 2)


def presentar_cruce(cruce: dict, cfg: dict, limite: int = 25) -> dict:
    """La PRESENTACIÓN de un cruce ya calculado (puro; 2026-11-19, Edison: «resultados profesionales de manera sencilla»):

    - `calculadas`: [{nombre, op, a, b}] columnas nuevas, celda por celda, sobre la matriz del cruce (las sumas, o los
      conteos si no se suma): «Pobreza no extrema» = total − extrema, la variación de 2025 respecto de 2024;
    - `ordenar_por`: una columna (también una calculada) o «_total», y `descendente`: las filas por su cifra, para un ranking;
    - `referencia` y `referencia_lugar` («arriba» o «abajo»): una fila que se fija aparte del orden y se destaca (el Perú);
    - recorta las filas a `limite` después de ordenar (la referencia no cuenta).

    La matriz y las columnas calculadas van en el mismo `sumas` (o `celdas`); cada columna dice si es calculada."""
    cr = dict(cruce)
    suma = cr.get("sumas") is not None
    matriz = {k: dict(v) for k, v in (cr.get("sumas") if suma else cr.get("celdas") or {}).items()}
    columnas = [dict(c) for c in cr.get("columnas") or []]
    existentes = {str(c["valor"]) for c in columnas}
    for calc in cfg.get("calculadas") or []:
        if not isinstance(calc, dict):
            continue
        nombre, op, a, b = (str(calc.get(k) or "").strip() for k in ("nombre", "op", "a", "b"))
        if not nombre or op not in OPERACIONES or nombre in existentes or a not in existentes or b not in existentes:
            continue
        for fila in matriz:
            v = calcular(op, numero_de(matriz[fila].get(a)), numero_de(matriz[fila].get(b)))
            if v is not None:
                matriz[fila][nombre] = v
        columnas.append({"valor": nombre, "calculada": True, "op": op, "a": a, "b": b})
        existentes.add(nombre)
    filas = [dict(f) for f in cr.get("filas") or []]
    por = str(cfg.get("ordenar_por") or "")
    if por:
        total = cr.get("totales_sumas_filas" if suma else "totales_filas") or {}
        valor = (lambda f: numero_de(total.get(f["valor"]))) if por == "_total" else (lambda f: numero_de(matriz.get(f["valor"], {}).get(por)))
        con = [f for f in filas if valor(f) is not None]
        sin = [f for f in filas if valor(f) is None]
        con.sort(key=valor, reverse=bool(cfg.get("descendente")))
        filas = con + sin
    ref = str(cfg.get("referencia") or "").strip()
    fija = next((f for f in filas if str(f["valor"]) == ref), None) if ref else None
    if fija is not None:
        filas = [f for f in filas if f is not fija]
    filas = filas[:max(1, limite)]
    if fija is not None:
        fija = {**fija, "referencia": True}
        filas = [*filas, fija] if cfg.get("referencia_lugar") == "abajo" else [fija, *filas]
    cr["filas"] = filas
    cr["columnas"] = columnas
    cr["sumas" if suma else "celdas"] = matriz
    cr["referencia"] = fija["valor"] if fija is not None else ""
    return cr


def indicadores(filas: list[dict], fuente: Fuente | None, columnas: Iterable[str]) -> dict:
    """{total, faltantes: {campo: n}, numericos: {campo: {suma, promedio, minimo, maximo, con_dato}}, procedencias: {texto: n}}
    de lo filtrado (puro). Nada se estima: una suma con faltantes dice cuántos faltan."""
    columnas = list(columnas)
    faltantes = {c: sum(1 for f in filas if vacio(f.get(c))) for c in columnas}
    numericos: dict[str, dict] = {}
    for c in columnas:
        campo = fuente.campo(c) if fuente else None
        if campo is None or campo.tipo not in ("numero", "monto") or not campo.sumable:
            continue
        vigente = periodo_vigente(filas, campo)
        valores = [n for n in (sumable(f, campo, c, vigente) for f in filas) if n is not None]
        if valores:
            numericos[c] = {"suma": round(sum(valores), 2), "promedio": round(sum(valores) / len(valores), 2),
                            "minimo": min(valores), "maximo": max(valores), "con_dato": len(valores)}
            if vigente:
                # Las filas con el monto de otro periodo (o sin periodo): no se suman y se dice cuántas son.
                numericos[c].update({"periodo": vigente,
                                     "de_otro_periodo": sum(1 for f in filas if numero_de(f.get(c)) is not None) - len(valores)})
    procedencias = Counter(texto_de(f.get("_procedencia")) or "sin procedencia declarada" for f in filas)
    return {"total": len(filas), "faltantes": {k: v for k, v in faltantes.items() if v}, "numericos": numericos,
            "procedencias": dict(procedencias.most_common())}


def proyectar(filas: list[dict], columnas: list[str], fuente: Fuente | None = None) -> list[list]:
    """Las filas como listas de celdas en el orden de `columnas`, con los valores normalizados (None = faltante)."""
    campos = [fuente.campo(c) if fuente else None for c in columnas]
    salida = []
    for f in filas:
        salida.append([normalizar(f, c) if c is not None else (None if vacio(f.get(k)) else f.get(k)) for k, c in zip(columnas, campos)])
    return salida


def enlace_de(fila: dict, fuente: Fuente) -> str:
    """La ruta web de una fila: la que trae (`_enlace`) o la plantilla de la fuente con sus campos."""
    if fila.get("_enlace"):
        return str(fila["_enlace"])
    if not fuente.ruta:
        return ""
    try:
        return fuente.ruta.format(**{k: texto_de(v) for k, v in fila.items()})
    except (KeyError, IndexError, ValueError):
        return ""


# --- la configuración y su ejecución ---------------------------------------------------------------------------


def normalizar_config(config: dict, fuente: Fuente | None = None) -> dict:
    """La configuración con sus valores por defecto: las columnas predeterminadas de la fuente si no eligió ninguna, el
    orden por defecto, el límite acotado."""
    c = dict(config or {})
    columnas = [x for x in (c.get("columnas") or []) if isinstance(x, str)]
    if not columnas and fuente is not None:
        columnas = list(fuente.predeterminadas) or [x.clave for x in fuente.campos[:8]]
    orden = [o for o in (c.get("orden") or []) if isinstance(o, dict) and o.get("campo")]
    if not orden and fuente is not None and fuente.orden:
        orden = [{"campo": fuente.orden.lstrip("-"), "descendente": fuente.orden.startswith("-")}]
    try:
        limite = max(1, min(int(c.get("limite") or 500), LIMITE_FILAS))
    except (TypeError, ValueError):
        limite = 500
    agrupar_ = c.get("agrupar") if isinstance(c.get("agrupar"), dict) and (c.get("agrupar") or {}).get("campo") else None
    cruce = c.get("cruce") if isinstance(c.get("cruce"), dict) and (c.get("cruce") or {}).get("filas") and (c.get("cruce") or {}).get("columnas") else None
    return {"fuente": c.get("fuente") or (fuente.clave if fuente else ""), "columnas": columnas,
            "filtros": [f for f in (c.get("filtros") or []) if isinstance(f, dict) and f.get("campo")], "orden": orden,
            "agrupar": agrupar_, "cruce": cruce, "limite": limite, "presentacion": c.get("presentacion") or "tabla",
            "agregados": _ids(c.get("agregados")), "orden_manual": _ids(c.get("orden_manual")),
            # Lo elegido en el panel común de filtros (facetas; tiqsi/facetas.py) y si sus conteos son sobre todo.
            "facetas": {k: e for k, e in (c.get("facetas") or {}).items() if isinstance(k, str) and isinstance(e, dict)}
            if isinstance(c.get("facetas"), dict) else {},
            "facetas_universo": bool(c.get("facetas_universo")),
            # La PRESENTACIÓN (2026-11-18, Edison: «que el consolidado tenga esas capacidades… y mejor todavía»): el gráfico
            # que se dibuja (tipo, series, ejes, referencias; lo lee el anfitrión) y si los registros van como anexo del PDF.
            "grafico": c.get("grafico") if isinstance(c.get("grafico"), dict) and c["grafico"].get("tipo") else None,
            "anexo": bool(c.get("anexo"))}


def _ids(v) -> list[str]:
    """Una lista de ids de fila como texto, sin repetidos ni vacíos, en su orden."""
    salida: list[str] = []
    for x in v if isinstance(v, (list, tuple)) else []:
        t = texto_de(x).strip()
        if t and t not in salida:
            salida.append(t)
    return salida[:LIMITE_FILAS]


def id_de(fila: dict) -> str:
    """El id de una fila como texto (el `_id` que pone su módulo): con él se agrega y se ordena a mano."""
    return texto_de(fila.get("_id"))


def con_agregados(filas: list[dict], filtradas: list[dict], agregados: list[str]) -> list[dict]:
    """Las filtradas más las AGREGADAS A MANO que los filtros dejaron fuera (puro): un registro agregado se ve aunque no
    cumpla los filtros; uno que ya estaba no se repite; un id que ya no existe se ignora."""
    if not agregados:
        return filtradas
    ya = {id_de(f) for f in filtradas}
    quiero = set(agregados)
    return filtradas + [f for f in filas if id_de(f) in quiero and id_de(f) not in ya]


def con_orden_manual(filas: list[dict], orden_manual: list[str]) -> list[dict]:
    """El ORDEN A MANO sobre el automático (puro): las filas que la persona ordenó se reparten, en su orden, los puestos que
    ellas ocupan en el orden automático; las demás (una agregada después, una nueva que entró por los filtros) se quedan
    en el puesto que el orden automático les da. Así, ordenar a mano no saca de su lugar a lo que llega después."""
    if not orden_manual:
        return filas
    pos = {k: i for i, k in enumerate(orden_manual)}
    manuales = iter(sorted((f for f in filas if id_de(f) in pos), key=lambda f: pos[id_de(f)]))
    return [next(manuales) if id_de(f) in pos else f for f in filas]


def validar(config: dict, fuente: Fuente) -> list[str]:
    """Lo que no cuadra entre la configuración y la fuente (vacío = válida)."""
    e = []
    claves = {c.clave for c in fuente.campos}
    for col in config.get("columnas") or []:
        if col not in claves:
            e.append(f"la columna «{col}» no es de la fuente «{fuente.clave}»")
    for f in config.get("filtros") or []:
        if f.get("campo") not in claves:
            e.append(f"el filtro por «{f.get('campo')}» no es de la fuente")
        elif (f.get("op") or "igual") not in OPERADORES:
            e.append(f"el operador «{f.get('op')}» no existe")
    for o in config.get("orden") or []:
        if o.get("campo") not in claves:
            e.append(f"el orden por «{o.get('campo')}» no es de la fuente")
    ag = config.get("agrupar") or {}
    if ag and ag.get("campo") not in claves:
        e.append(f"agrupar por «{ag.get('campo')}» no es de la fuente")
    if ag and (ag.get("granularidad") or "") not in GRANULARIDADES:
        e.append(f"la granularidad «{ag.get('granularidad')}» no existe")
    for s in (ag.get("sumar") or []) if ag else []:
        c = fuente.campo(s)
        if c is None or c.tipo not in ("numero", "monto"):
            e.append(f"«{s}» no se puede sumar")
    cr = config.get("cruce") or {}
    for k in ("filas", "columnas"):
        if cr and cr.get(k) not in claves:
            e.append(f"el cruce por «{cr.get(k)}» no es de la fuente")
    if cr and cr.get("sumar"):
        c = fuente.campo(cr["sumar"])
        if c is None or c.tipo not in ("numero", "monto"):
            e.append(f"«{cr['sumar']}» no se puede sumar en el cruce")
    return e


def ejecutar(fuente: Fuente, filas: list[dict], config: dict) -> dict:
    """El consolidado entero sobre las filas que dio el módulo (puro): filtra, ordena, proyecta las columnas, agrupa y cruza
    si se pidió, y cuenta los indicadores y los faltantes. `filas` trae TODAS las filas de la tabla (recortadas a `limite`);
    `total` es cuántas pasaron los filtros."""
    from tiqsi import facetas as fc

    cfg = normalizar_config(config, fuente)
    fijos = filtrar(filas, cfg["filtros"], fuente)
    # El panel común de filtros (2026-11-10, fase 3): las facetas de las columnas que se muestran, sobre lo que dejan los
    # filtros fijos de la configuración; sus conteos aplican las demás facetas y no la propia (tiqsi/facetas.py).
    facetas = fc.facetas_de(fuente, fijos, claves=cfg["columnas"], seleccion=cfg["facetas"])
    base = fc.filtrar(fijos, facetas, cfg["facetas"]) if cfg["facetas"] else fijos
    filtradas = con_orden_manual(ordenar(con_agregados(filas, base, cfg["agregados"]), cfg["orden"], fuente), cfg["orden_manual"])
    por_filtros = {id_de(f) for f in base}
    columnas = cfg["columnas"]
    salida = {
        "fuente": fuente.clave, "configuracion": cfg, "errores": validar(cfg, fuente),
        "columnas": [{"clave": k, **((fuente.campo(k) or Campo(k, k)).como_dict())} for k in columnas],
        "filas": proyectar(filtradas[: cfg["limite"]], columnas, fuente),
        "enlaces": [enlace_de(f, fuente) for f in filtradas[: cfg["limite"]]],
        "procedencias": [texto_de(f.get("_procedencia")) for f in filtradas[: cfg["limite"]]],
        # El id de cada fila (para agregar, quitar y ordenar a mano desde la pantalla).
        "ids": [id_de(f) for f in filtradas[: cfg["limite"]]],
        # Las que están SOLO porque se agregaron a mano (los filtros las dejarían fuera): las únicas que se quitan a mano.
        "fuera_de_filtros": [id_de(f) for f in filtradas[: cfg["limite"]] if id_de(f) not in por_filtros],
        "total": len(filtradas), "recortado": len(filtradas) > cfg["limite"],
        "indicadores": indicadores(filtradas, fuente, columnas),
        "filtros_texto": " · ".join(x for x in (describir_filtros(cfg["filtros"], fuente), fc.describir(facetas, cfg["facetas"])) if x),
        "facetas": facetas,
        "conteos": fc.contar(fijos, facetas, cfg["facetas"], cfg["facetas_universo"]),
    }
    if cfg["agrupar"]:
        ag = cfg["agrupar"]
        salida["grupos"] = {"campo": ag["campo"], "etiqueta": (fuente.campo(ag["campo"]) or Campo(ag["campo"], ag["campo"])).etiqueta,
                            "granularidad": ag.get("granularidad") or "", "sumar": list(ag.get("sumar") or []),
                            "periodos": periodos_de(filtradas, fuente, ag.get("sumar") or []),
                            "items": agrupar(filtradas, ag["campo"], fuente, ag.get("granularidad") or "", ag.get("sumar") or [], int(ag.get("limite") or 0))}
    if cfg["cruce"]:
        cr = cfg["cruce"]
        suma = fuente.campo(cr.get("sumar") or "")
        suma = suma if suma is not None and suma.tipo in ("numero", "monto") else None
        limite = _limite_cruce(cr, suma)
        # Todas las filas si se ordenan por una cifra o se fija una referencia: se recortan después (`presentar_cruce`).
        todas = 10 ** 6 if (cr.get("ordenar_por") or cr.get("referencia")) else None
        crudo = cruzar(filtradas, cr["filas"], cr["columnas"], fuente, granularidad=cr.get("granularidad") or "",
                       sumar=suma.clave if suma else "", limite=limite, limite_filas=todas)
        salida["cruce"] = {"filas_por": cr["filas"], "columnas_por": cr["columnas"],
                           "etiqueta_filas": (fuente.campo(cr["filas"]) or Campo(cr["filas"], cr["filas"])).etiqueta,
                           "etiqueta_columnas": (fuente.campo(cr["columnas"]) or Campo(cr["columnas"], cr["columnas"])).etiqueta,
                           "etiqueta_sumar": suma.etiqueta if suma else "",
                           # Si la cifra no se suma (una serie mezcla años o variables), cada celda es UNA cifra: sin totales.
                           "cifras": bool(suma is not None and not suma.sumable),
                           **presentar_cruce(crudo, cr, limite)}
    return salida


def _limite_cruce(cr: dict, suma: Campo | None = None) -> int:
    """Cuántos valores de cada dimensión muestra un cruce: el `limite` de su configuración hasta 60 (2026-11-18: el Perú y sus
    25 departamentos son 26 filas); sin él, 25, o 60 si cada celda es una cifra que no se suma (2026-11-19: un cuadro por
    departamento no pierde a nadie por omisión)."""
    por_omision = 60 if suma is not None and not suma.sumable else 25
    try:
        return max(1, min(int(cr.get("limite") or por_omision), 60))
    except (TypeError, ValueError):
        return por_omision


def fuentes_con(fuentes: Iterable[Fuente], campo: str) -> list[Fuente]:
    """Las fuentes que hablan de un mismo asunto por `campo` (un CUI, una entidad): el expediente consolidado las recorre."""
    return [f for f in fuentes if campo in f.enlaces or f.campo(campo) is not None]


def filtro_de_enlace(fuente: Fuente, campo: str, valor: str) -> dict:
    """El filtro con que una fuente se restringe a un asunto: por igualdad de la forma comparable del identificador que
    el campo declara en `enlaces` (`comparable`; las listas cuentan cada valor)."""
    return {"campo": campo, "op": "igual", "valor": valor, "identificador": fuente.enlaces.get(campo, "")}


def sugerir(fuentes_y_filas: list[tuple[Fuente, list[dict]]], maximo: int = 12) -> list[dict]:
    """Consolidados que los datos ya permiten (puro y determinista, sin modelo alguno): por cada fuente con filas, las
    dimensiones agrupables con entre dos y treinta valores distintos (y los montos que se pueden sumar por ellas), y los
    cruces entre fuentes que comparten un enlace. Ordenadas por cuánto dicen (filas × valores distintos)."""
    salida = []
    for fuente, filas in fuentes_y_filas:
        if not filas:
            continue
        montos = [c.clave for c in fuente.campos if c.tipo in ("numero", "monto") and any(numero_de(f.get(c.clave)) is not None for f in filas)]
        for c in fuente.campos:
            if not c.agrupable or c.tipo in ("numero", "monto", "booleano", "usuario"):
                continue
            distintos = {granular(v, "mes") if c.tipo == "fecha" else texto_de(v) for f in filas for v in valores_de(f.get(c.clave)) if not vacio(v)}
            if not 2 <= len(distintos) <= 30:
                continue
            peso = len(filas) * len(distintos)
            salida.append({"titulo": f"{fuente.nombre} por {c.etiqueta.lower()}", "fuente": fuente.clave, "peso": peso,
                           "motivo": f"{len(filas)} {fuente.objeto}(s) en {len(distintos)} valores de «{c.etiqueta}»",
                           "configuracion": {"fuente": fuente.clave, "agrupar": {"campo": c.clave, "granularidad": "mes" if c.tipo == "fecha" else "",
                                                                                 "sumar": montos[:1]}, "presentacion": "grupos"}})
    enlaces: dict[str, list[tuple[Fuente, int]]] = defaultdict(list)
    for fuente, filas in fuentes_y_filas:
        if filas:
            for campo in fuente.enlaces:
                con_dato = sum(1 for f in filas if not vacio(f.get(campo)))
                if con_dato:
                    enlaces[fuente.enlaces[campo]].append((fuente, con_dato))
    expedientes = []
    for ident, lista in enlaces.items():
        if len({f.clave for f, _ in lista}) >= 2:
            expedientes.append({"titulo": f"Expediente consolidado por {ident}", "fuente": "", "peso": sum(n for _, n in lista) * len(lista),
                                "motivo": "comparten ese identificador: " + ", ".join(sorted({f.nombre for f, _ in lista})),
                                "configuracion": {"expediente": ident}})
    expedientes.sort(key=lambda s: -s["peso"])
    salida += expedientes[:3]
    salida.sort(key=lambda s: -s["peso"])
    return salida[:maximo]
