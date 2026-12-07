"""tiqsi/facetas.py — EL MOTOR COMÚN DE FILTROS (facetas), lo puro del servidor (2026-11-10; fase 2 del plan de los filtros
que aprobó Edison). La misma semántica que `web/src/facetas.ts` (la de la pantalla), para lo que filtra y cuenta el
servidor (el Generador de consolidados, la Mesa de Partes):

  - entre filtros distintos se cruza con Y; dentro de un filtro, con O;
  - el conteo de cada opción aplica los DEMÁS filtros y no el propio (o, con `universo`, cuenta sobre todo);
  - se cuentan registros distintos por su `_id` (o `id`);
  - lo vacío es «(sin dato)» y no es 0; en un rango, lo sin dato entra solo si se pide (`sinDato`).

Una faceta: {"clave", "etiqueta", "tipo": categoria|rango|fecha|codigos, "grupo", "seccion", "padre", "orden", "formato", "fuente"}.
Una elección: {"valores": [...]} · {"min", "max", "sinDato"} · {"desde", "hasta", "sinDato"} · {"codigos": [...]}.
Sin dependencias; lo prueba tests/test_facetas.py.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Any, Iterable

from tiqsi.consolidados import Campo, Fuente, numero_de, texto_de, vacio

SIN_DATO = "(sin dato)"


def _id(r: dict) -> str:
    return texto_de(r.get("_id", r.get("id")))


def valores_de(r: dict, clave: str) -> list[str]:
    v = r.get(clave)
    if vacio(v):
        return [""]
    if isinstance(v, (list, tuple, set)):
        return [texto_de(x).strip() for x in v if not vacio(x)] or [""]
    if isinstance(v, bool):
        return ["Sí" if v else "No"]
    return [texto_de(v).strip()]


def activa(e: dict | None) -> bool:
    if not e:
        return False
    return bool(e.get("valores") or e.get("codigos") or e.get("min") is not None or e.get("max") is not None
                or e.get("desde") or e.get("hasta"))


def _codigo(t: str) -> str:
    return "".join(str(t).upper().split())


def cumple_una(r: dict, f: dict, e: dict | None) -> bool:
    if not activa(e):
        return True
    tipo = f.get("tipo", "categoria")
    if tipo == "categoria":
        quiero = set(e.get("valores") or [])
        return any(v in quiero for v in valores_de(r, f["clave"]))
    if tipo == "codigos":
        quiero = {_codigo(c) for c in e.get("codigos") or []}
        return any(_codigo(v) in quiero for v in valores_de(r, f["clave"]))
    if tipo == "rango":
        n = numero_de(r.get(f["clave"]))
        if n is None:
            return bool(e.get("sinDato"))
        return (e.get("min") is None or n >= float(e["min"])) and (e.get("max") is None or n <= float(e["max"]))
    d = texto_de(r.get(f["clave"]))[:10]
    if not d:
        return bool(e.get("sinDato"))
    return (not e.get("desde") or d >= e["desde"]) and (not e.get("hasta") or d <= e["hasta"])


def cumple(r: dict, facetas: list[dict], sel: dict, excepto: str | None = None) -> bool:
    return all(f["clave"] == excepto or cumple_una(r, f, sel.get(f["clave"])) for f in facetas)


def filtrar(filas: Iterable[dict], facetas: list[dict], sel: dict) -> list[dict]:
    return [r for r in filas if cumple(r, facetas, sel)]


def distintos(filas: Iterable[dict]) -> int:
    return len({_id(r) for r in filas})


def _ordenar(f: dict, opciones: list[dict]) -> list[dict]:
    orden = list(f.get("orden") or [])

    def llave(o: dict) -> tuple:
        if not o["valor"]:
            return (2, 0, "")
        i = orden.index(o["valor"]) if o["valor"] in orden else 999
        return (0 if i < 999 else 1, i, o["valor"].lower())

    return sorted(opciones, key=llave)


def opciones(filas: list[dict], facetas: list[dict], sel: dict, f: dict, universo: bool = False) -> list[dict]:
    """Las opciones de una faceta de categoría con su cuenta de registros distintos (ver el módulo)."""
    base = filas if universo else [r for r in filas if cumple(r, facetas, sel, f["clave"])]
    ids: dict[str, set] = defaultdict(set)
    for r in base:
        for v in set(valores_de(r, f["clave"])):
            ids[v].add(_id(r))
    todas = set() if (f.get("padre") and not universo) else {v for r in filas for v in valores_de(r, f["clave"])}
    todas |= set((sel.get(f["clave"]) or {}).get("valores") or []) | set(ids)
    return _ordenar(f, [{"valor": v, "cuenta": len(ids.get(v, ()))} for v in todas])


def rango_de(filas: list[dict], clave: str) -> dict:
    ns = [numero_de(r.get(clave)) for r in filas]
    con = [n for n in ns if n is not None]
    return {"min": min(con) if con else None, "max": max(con) if con else None, "con_dato": len(con), "sin_dato": len(ns) - len(con)}


GRUPOS = {"codigos": "Identificación", "categoria": "Datos", "rango": "Montos y cifras", "fecha": "Fechas"}


def facetas_de(fuente: Fuente, filas: list[dict] | None = None, max_opciones: int = 60, claves: Iterable[str] | None = None,
               seleccion: dict | None = None) -> list[dict]:
    """Las facetas de una fuente del motor de consolidados, según el tipo de cada campo: los montos y números, rangos; las
    fechas, intervalos; los identificadores de enlace (CUI, proyecto de ley), códigos pegados; lo demás agrupable, categoría
    (si sus valores distintos no pasan de `max_opciones`); lo que no se filtra, fuera.

    Primero EL CATÁLOGO de la fuente (`Fuente.facetas`, 2026-11-12): esos campos, en ese orden y con el grupo y la sección
    que declaran (los nombres oficiales), aunque la tabla no los muestre. Después, con `claves`, los demás campos que la
    tabla muestra (así el panel no abruma) más los que ya tienen algo elegido en `seleccion`, en el grupo de su tipo
    (`GRUPOS`) si no declaran otro. Con `filas`, se omite lo que no sirve para filtrar: una categoría con un solo valor, un
    rango o unos códigos sin datos (salvo que ya tenga algo elegido). Las personas (`usuario`) no van: su valor es un número
    de cuenta."""
    seleccion = seleccion or {}
    quiero = None if claves is None else set(claves) | {k for k, e in seleccion.items() if activa(e)}
    catalogo = [c for c in (fuente.campo(k) for k in fuente.facetas) if c is not None]
    del_catalogo = {c.clave for c in catalogo}
    resto = [c for c in fuente.campos if c.clave not in del_catalogo and (quiero is None or c.clave in quiero)]
    salida = []
    for c in [*catalogo, *resto]:
        f = _faceta(fuente, c, filas, max_opciones, activa(seleccion.get(c.clave)))
        if f is not None:
            salida.append(f)
    return salida


def _faceta(fuente: Fuente, c: Campo, filas: list[dict] | None, max_opciones: int, elegida: bool) -> dict | None:
    """La faceta de un campo, o None si no se filtra o (con `filas`) no sirve para filtrar."""
    if not c.filtrable:
        return None
    base = {"clave": c.clave, "etiqueta": c.etiqueta_filtro or c.etiqueta, "fuente": c.procedencia}
    if c.tipo in ("monto", "numero"):
        f = {**base, "tipo": "rango", "formato": "monto" if c.tipo == "monto" else "numero"}
        if filas is not None and not elegida and not any(numero_de(r.get(c.clave)) is not None for r in filas):
            return None
    elif c.tipo == "fecha":
        f = {**base, "tipo": "fecha"}
        if filas is not None and not elegida and not any(texto_de(r.get(c.clave)) for r in filas):
            return None
    elif c.clave in fuente.enlaces and fuente.enlaces[c.clave] in ("cui", "pl", "oficio", "norma"):
        f = {**base, "tipo": "codigos"}
        if filas is not None and not elegida and not any(valores_de(r, c.clave) != [""] for r in filas):
            return None
    elif c.agrupable and c.tipo in ("texto", "lista", "booleano"):
        if filas is not None:
            distintos_ = {v for r in filas for v in valores_de(r, c.clave)}
            if len(distintos_) > max_opciones or (len(distintos_) < 2 and not elegida):
                return None
        f = {**base, "tipo": "categoria"}
    else:
        return None
    f["grupo"] = c.grupo or GRUPOS[f["tipo"]]
    if c.seccion:
        f["seccion"] = c.seccion
    if c.orden:
        f["orden"] = list(c.orden)
    if c.padre:
        f["padre"] = c.padre
    return f


def _numero_corto(n: float, formato: str = "") -> str:
    t = f"{n:,.0f}" if float(n).is_integer() or formato == "monto" else f"{n:,.2f}"
    return f"S/ {t}" if formato == "monto" else (f"{t} %" if formato == "porcentaje" else t)


def describir(facetas: list[dict], sel: dict) -> str:
    """Lo elegido en las facetas en una línea (la nota de la exportación y del informe), como `resumen` de facetas.ts:
    «Estado: Activo, Desactivado temporal · PIM: de S/ 0 a S/ 1,000,000 o sin dato · CUI: 3 códigos»."""
    partes = []
    for f in facetas:
        e = sel.get(f["clave"])
        if not activa(e):
            continue
        if f["tipo"] == "categoria":
            t = ", ".join(v or SIN_DATO for v in e.get("valores") or [])
        elif f["tipo"] == "codigos":
            n = len(e.get("codigos") or [])
            t = f"{n} {'código' if n == 1 else 'códigos'}"
        elif f["tipo"] == "rango":
            a, b, fm = e.get("min"), e.get("max"), f.get("formato") or ""
            t = (f"de {_numero_corto(a, fm)} a {_numero_corto(b, fm)}" if a is not None and b is not None
                 else f"desde {_numero_corto(a, fm)}" if a is not None else f"hasta {_numero_corto(b, fm)}")
            t += " o sin dato" if e.get("sinDato") else ""
        else:
            d, h = e.get("desde"), e.get("hasta")
            t = f"del {d} al {h}" if d and h else (f"desde el {d}" if d else f"hasta el {h}")
            t += " o sin dato" if e.get("sinDato") else ""
        partes.append(f"{f['etiqueta']}: {t}")
    return " · ".join(partes)


def contar(filas: list[dict], facetas: list[dict], sel: dict, universo: bool = False) -> dict:
    """Todo lo que la pantalla necesita de una vez: {total (distintos), quedan (distintos tras filtrar), facetas: {clave:
    {opciones} | {rango}}}."""
    quedan = filtrar(filas, facetas, sel)
    salida: dict[str, Any] = {"total": distintos(filas), "quedan": distintos(quedan), "facetas": {}}
    for f in facetas:
        if f["tipo"] == "categoria":
            salida["facetas"][f["clave"]] = {"opciones": opciones(filas, facetas, sel, f, universo)}
        elif f["tipo"] == "rango":
            salida["facetas"][f["clave"]] = {"rango": rango_de(filas if universo else [r for r in filas if cumple(r, facetas, sel, f["clave"])], f["clave"])}
    return salida


__all__ = ["GRUPOS", "SIN_DATO", "Campo", "activa", "contar", "cumple", "cumple_una", "describir", "distintos", "facetas_de", "filtrar", "opciones",
           "rango_de", "valores_de"]
