"""tiqsi/apa.py — las fuentes como referencia APA 7, para todos los módulos (2026-11-16, Edison: «las fuentes deben ser
estrictamente en sistema APA, en todo el sistema Qillqa y sus brazos, sin excepción, a menos que se pida otra opción»).

Nació en el Observatorio (`qhawana/apa.py`, 2026-11-14) para los conjuntos de datos y se trajo aquí para que Qhawana, Rimay,
Yachay, Punku, Yupay y Qillqa usen la misma regla; `qhawana.apa` la reexporta. Su espejo en la web es
`web/src/apa.ts` (`@qillqa/tiqsi/apa`): las dos van juntas y prueban los mismos casos (`tests/test_apa.py`,
`web/pruebas/apa.test.ts`). Puro, sin dependencias.

- **Conjunto de datos** (`partes`, `texto`, `referencia`): «Autor. (Año). *Título* [Conjunto de datos]. Cola. URL».
  Los paquetes de datafw escriben su fuente de varias formas («MEF — SIAF, volcados…», «INEI. Encuesta…»); se llevan a
  esa. El autor institucional con su nombre, no la sigla. No inventa: sin año, el que se dé o «s. f.»; sin URL, sin URL.
- **Norma peruana** (`referencia_norma`): «Ley N.° 27506, Ley de Canon. (2001). *Diario Oficial El Peruano*, 10 de julio
  de 2001. URL», la forma de Yachay (`yachay/docs/fichas-y-citas-apa.md`, @legislation de biblatex-apa).
- **Noticia** (`referencia_noticia`): «Autor, A. (2026, 16 de noviembre). Titular. *Medio*. URL»; sin autor, el titular
  va primero.
- **Página web** (`referencia_pagina`): «Autor. (Año). *Título*. Sitio. URL».

`cursiva` = (abre, cierra) marca lo que APA pone en cursiva: «_», «_» para el chat; `CURSIVA` para quien dibuja con su
propia letra (el pie de las imágenes del Observatorio); «<i>», «</i>» para HTML.
"""
from __future__ import annotations

import re

# Las siglas que los paquetes usan como autor, con su nombre (APA pide el nombre del autor institucional).
SIGLAS = {
    "BCRP": "Banco Central de Reserva del Perú", "INEI": "Instituto Nacional de Estadística e Informática",
    "MEF": "Ministerio de Economía y Finanzas", "MINEDU": "Ministerio de Educación", "MINSA": "Ministerio de Salud",
    "SUNAT": "Superintendencia Nacional de Aduanas y de Administración Tributaria", "MTPE":
    "Ministerio de Trabajo y Promoción del Empleo", "MIDIS": "Ministerio de Desarrollo e Inclusión Social",
    "MININTER": "Ministerio del Interior", "SBS": "Superintendencia de Banca, Seguros y AFP", "MINEM":
    "Ministerio de Energía y Minas", "MINAM": "Ministerio del Ambiente", "RENIEC":
    "Registro Nacional de Identificación y Estado Civil", "JNE": "Jurado Nacional de Elecciones", "ONPE":
    "Oficina Nacional de Procesos Electorales", "CEPLAN": "Centro Nacional de Planeamiento Estratégico",
    "MVCS": "Ministerio de Vivienda, Construcción y Saneamiento", "ONU": "Organización de las Naciones Unidas",
    "OIT": "Organización Internacional del Trabajo", "CEIC": "Comité Estadístico Interinstitucional de la Criminalidad",
    "PRODUCE": "Ministerio de la Producción", "SUNAFIL": "Superintendencia Nacional de Fiscalización Laboral",
    "SERVIR": "Autoridad Nacional del Servicio Civil", "INDECOPI":
    "Instituto Nacional de Defensa de la Competencia y de la Protección de la Propiedad Intelectual",
}
# Autores que una fuente escribe antes de la primera coma («Banco Mundial, WDI …»): las siglas y estos nombres.
AUTORES_CON_COMA = {*SIGLAS, "BANCO MUNDIAL", "CEPAL", "FAO", "UNICEF", "OMS", "OPS", "PNUD", "FMI",
                    "CONTRALORÍA GENERAL DE LA REPÚBLICA", "DEFENSORÍA DEL PUEBLO"}
DESCRIPCION = "[Conjunto de datos]"
# Las marcas del título para quien lo escribe en cursiva con su propia letra (el pie de las imágenes, `graficos.py`).
CURSIVA = ("\x01", "\x02")

_AUTOR_ANIO = re.compile(r"^(?P<autor>[^()]{2,200}?)\s*\((?P<anio>\d{4}[a-z]?|s\.\s?f\.)\)\.?\s*(?P<resto>.*)$")
_RAYA = re.compile(r"^(?P<autor>[^—–.]{2,80}?)\s+[—–]\s+(?P<resto>.+)$")
_PUNTO = re.compile(r"^(?P<autor>[A-ZÁÉÍÓÚÑ][^.]{2,160}?)\.\s+(?P<resto>.+)$")
_COMA = re.compile(r"^(?P<autor>[^,]{2,40}?),\s+(?P<resto>.+)$")
# «BCRPData, serie PN07845NM: Tasas de interés …» (la forma de los paquetes con una serie del BCRP)
_SERIE_BCRP = re.compile(r"^BCRPData,\s+series?\s+(?P<codigo>[A-Z0-9]{6,12})(?::\s*(?P<titulo>.+))?$")


def _autor(texto: str) -> str:
    """El autor institucional con su nombre: «MEF» → «Ministerio de Economía y Finanzas»; «INEI/CEIC», el primero."""
    a = " ".join(str(texto or "").split()).strip(" ,.;")
    return SIGLAS.get(a.upper(), SIGLAS.get(a.split("/")[0].strip().upper(), a) if "/" in a else a)


def _titulo_y_cola(resto: str) -> tuple[str, str]:
    """El título es la primera oración; lo que sigue (la edición, el informe) va después, en redonda."""
    r = " ".join(str(resto or "").split()).strip()
    partes = re.split(r"(?<=[^A-Z.])\.\s+(?=[A-ZÁÉÍÓÚÑ¿])", r, maxsplit=1)
    titulo = partes[0].rstrip(". ")
    return titulo, (partes[1].rstrip(". ") if len(partes) > 1 else "")


def partes(fuente: str, url: str = "", anio: str | int | None = None) -> dict:
    """La fuente en sus partes APA: {autor, anio, titulo, cola, descripcion, url}. Una fuente vacía da autor vacío."""
    t = " ".join(str(fuente or "").split()).strip()
    autor, anio_fuente, resto = "", "", t
    if m := _AUTOR_ANIO.match(t):
        autor, anio_fuente, resto = m["autor"], m["anio"], m["resto"]
    elif m := _RAYA.match(t):
        autor, resto = m["autor"], m["resto"]
    elif (m := _COMA.match(t)) and m["autor"].strip().upper() in AUTORES_CON_COMA:
        autor, resto = m["autor"], m["resto"]
    elif m := _PUNTO.match(t):
        autor, resto = m["autor"], m["resto"]
    if s := _SERIE_BCRP.match(" ".join(resto.split()).rstrip(".")):
        return {"autor": _autor(autor), "anio": anio_fuente or (str(anio) if anio else "") or "s. f.",
                "titulo": (s["titulo"] or f"Serie {s['codigo']}").replace(" - ", ": ", 1), "cola": "BCRPData",
                "descripcion": f"(Serie {s['codigo']}) {DESCRIPCION}" if s["titulo"] else DESCRIPCION,
                "url": str(url or "").strip()}
    titulo, cola = _titulo_y_cola(resto)
    if not autor:   # sin autor que se pueda separar: la fuente entera es el título, a nombre de quien la publica
        autor, titulo, cola = "", t.rstrip("."), ""
    return {"autor": _autor(autor), "anio": (anio_fuente or (str(anio) if anio else "") or "s. f.").replace("s.f.", "s. f."),
            "titulo": titulo, "cola": cola, "descripcion": DESCRIPCION, "url": str(url or "").strip()}


def texto(p: dict, cursiva: tuple[str, str] = ("", "")) -> str:
    """La referencia de unas partes; `cursiva` = (abre, cierra) para marcar el título («<i>», «</i>»)."""
    if not p.get("titulo"):
        return ""
    abre, cierra = cursiva
    cuerpo = f"{abre}{p['titulo']}{cierra} {p['descripcion']}."
    cola = f" {p['cola']}." if p.get("cola") else ""
    url = f" {p['url']}" if p.get("url") else ""
    if p.get("autor"):
        return f"{p['autor']}. ({p['anio']}). {cuerpo}{cola}{url}"
    # Sin autor (APA 7, 9.12): el título pasa al lugar del autor y la fecha va después (2026-11-16).
    return f"{cuerpo} ({p.get('anio') or 's. f.'}).{cola}{url}"


def autor_institucional(texto: str) -> str:
    """El autor institucional con su nombre: «MEF» → «Ministerio de Economía y Finanzas» (para quien completa un autor)."""
    return _autor(texto)


def referencia(fuente: str, url: str = "", anio: str | int | None = None) -> str:
    """La fuente como referencia APA 7 en texto llano (pura)."""
    return texto(partes(fuente, url, anio))


MESES = ("enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre",
         "diciembre")
DIARIO = "Diario Oficial El Peruano"


def fecha_larga(iso: str) -> str:
    """«2026-11-16» → «16 de noviembre de 2026»; lo que no es una fecha, vacío."""
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", str(iso or ""))
    if not m or not 1 <= int(m[2]) <= 12:
        return ""
    return f"{int(m[3])} de {MESES[int(m[2]) - 1]} de {m[1]}"


def _fecha_apa(iso: str, anio: str | int | None = None) -> str:
    """La fecha entre paréntesis de APA: «2026, 16 de noviembre», o solo el año, o «s. f.»."""
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", str(iso or ""))
    if m and 1 <= int(m[2]) <= 12:
        return f"{m[1]}, {int(m[3])} de {MESES[int(m[2]) - 1]}"
    a = str(anio or str(iso or "")[:4] or "").strip()
    return a if re.fullmatch(r"\d{4}[a-z]?", a) else "s. f."


def _fin(t: str) -> str:
    t = " ".join(str(t or "").split()).strip()
    return t if not t or t[-1] in ".?!" else t + "."


def referencia_norma(nombre: str, denominacion: str = "", anio: str | int | None = None, publicada: str = "",
                     url: str = "", cursiva: tuple[str, str] = ("", "")) -> str:
    """Una norma peruana: «Ley N.° 27506, Ley de Canon. (2001). *Diario Oficial El Peruano*, 10 de julio de 2001.» y la
    URL si se tiene. `nombre` con su número («Decreto Supremo N.° 007-2013-EF»); el año, el de publicación."""
    abre, cierra = cursiva
    n = " ".join(str(nombre or "").split()).rstrip(".,")
    d = " ".join(str(denominacion or "").split()).rstrip(".")
    a = str(anio or str(publicada or "")[:4] or "s. f.")
    dia = fecha_larga(publicada)
    cabeza = f"{n}, {d}" if d and d.lower() not in n.lower() else n
    pub = f"{abre}{DIARIO}{cierra}" + (f", {dia}" if dia and not str(publicada).endswith("-01-01") else "")
    return f"{cabeza}. ({a}). {pub}." + (f" {url.strip()}" if url and url.strip() else "")


def referencia_noticia(titular: str, medio: str, fecha: str = "", autor: str = "", url: str = "",
                       cursiva: tuple[str, str] = ("", "")) -> str:
    """Una nota de prensa: «Autor. (2026, 16 de noviembre). Titular. *Medio*. URL»; sin autor, el titular primero."""
    abre, cierra = cursiva
    t = _fin(titular)
    cuando = f"({_fecha_apa(fecha)})."
    m = f"{abre}{' '.join(str(medio or '').split()).rstrip('.')}{cierra}." if medio else ""
    u = f" {url.strip()}" if url and url.strip() else ""
    if autor and autor.strip():
        return f"{_fin(autor).rstrip('.')}. {cuando} {t} {m}{u}".replace("  ", " ").strip()
    return f"{t} {cuando} {m}{u}".replace("  ", " ").strip()


def referencia_pagina(titulo: str, autor: str = "", fecha: str = "", sitio: str = "", url: str = "",
                      anio: str | int | None = None, cursiva: tuple[str, str] = ("", "")) -> str:
    """Una página o consulta en línea: «Autor. (Año). *Título*. Sitio. URL» (el sitio se omite si es el autor)."""
    abre, cierra = cursiva
    a = _autor(autor) if autor else ""
    cuando = f"({_fecha_apa(fecha, anio)})."
    t = f"{abre}{' '.join(str(titulo or '').split()).rstrip('.')}{cierra}."
    s = f" {_fin(sitio)}" if sitio and sitio.strip() and sitio.strip() != a else ""
    u = f" {url.strip()}" if url and url.strip() else ""
    return (f"{a}. {cuando} {t}{s}{u}" if a else f"{t} {cuando}{s}{u}").strip()


# Lo mínimo de una referencia APA escrita a mano: el año (o «s. f.») entre paréntesis seguido de punto, «(2025).» o
# «(2026, 16 de noviembre).». Una fuente de un cuadro hecho con datos ajenos se escribe «Elaboración propia con datos de
# <referencia APA>»: también pasa.
_PROPIA = re.compile(r"^(?:elaboraci[oó]n|fotograf[ií]a|imagen|gr[aá]fico)\s+propi[ao]\.?$", re.I)
_FECHA_APA = re.compile(r"\((?:\d{4}[a-z]?|s\.\s?f\.)(?:,\s*[^)]{3,40})?\)\.")
EJEMPLO = ("Instituto Nacional de Estadística e Informática. (2025). Encuesta Nacional de Hogares (ENAHO) [Conjunto de "
           "datos]. https://proyectos.inei.gob.pe/microdatos/")


def parece_apa(texto: str) -> bool:
    """¿Una fuente escrita a mano tiene la forma APA (autor, «(año).», título)? Para avisar, no para bloquear. Puro."""
    t = " ".join(str(texto or "").split())
    if _PROPIA.match(t):   # una figura o foto del propio autor no se cita (APA 7, 7.36): basta decirlo
        return True
    m = _FECHA_APA.search(t)
    return bool(m and m.start() >= 3 and len(t) - m.end() >= 3)
