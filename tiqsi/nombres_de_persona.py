"""tiqsi/nombres_de_persona.py — cómo se comparan dos nombres de persona en la plataforma (2026-11-12, auditoría de
integraciones de Qillqa, pendiente 10). Puro, sin dependencias: lo usan el Directorio de Qillqa, la Mesa de Partes, la
Agenda y la Semana en vez de un criterio propio cada uno. (Los nombres de ARCHIVO son otra cosa: `tiqsi/nombres.py`.)

Tres criterios, de más estricto a más tolerante, y para qué sirve cada uno:

- `clave_nombre(a) == clave_nombre(b)`: las MISMAS palabras en cualquier orden («Pérez Quispe, Juan» = «Juan Pérez
  Quispe»); hacen falta dos palabras. Es el del Directorio para decir que dos fichas son la misma persona.
- `mismo_nombre(a, b)`: casi todas las palabras (de tres letras o más) del más corto están en el otro, dos al menos:
  «Cavero Cárdenas Jans Erik» = «Jans Erik Cavero Cárdenas» = «Jans Cavero». Para casar lo escrito a mano o leído de un
  documento con una ficha o una cuenta.
- `casar(nombre, candidatos)`: el ÚNICO candidato que casa (primero por la clave exacta, si no, por `mismo_nombre`); con
  dos o más, ninguno: no se adivina.
"""
from __future__ import annotations

import re
import unicodedata
from typing import Callable, Iterable, TypeVar

T = TypeVar("T")


def plano(texto: str | None) -> str:
    """Minúsculas, sin tildes ni signos (la ñ queda n), un solo espacio: «  José  PÉREZ-Ñañez » → «jose perez nanez»."""
    t = unicodedata.normalize("NFKD", texto or "")
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    return " ".join(re.findall(r"[a-z0-9]+", t))


def palabras(texto: str | None) -> list[str]:
    return plano(texto).split()


def clave_nombre(nombre: str | None) -> str:
    """El nombre como conjunto de palabras ordenadas; vacío si tiene una sola (un nombre suelto no basta)."""
    p = sorted(palabras(nombre))
    return " ".join(p) if len(p) >= 2 else ""


def mismo_nombre(a: str | None, b: str | None) -> bool:
    """¿El mismo nombre de persona aunque cambie el orden, falten tildes o falte alguna palabra?"""
    pa = {p for p in palabras(a) if len(p) >= 3}
    pb = {p for p in palabras(b) if len(p) >= 3}
    if not pa or not pb:
        return False
    corto, largo = (pa, pb) if len(pa) <= len(pb) else (pb, pa)
    return len(corto & largo) >= max(2, round(len(corto) * 0.75))


def casar(nombre: str | None, candidatos: Iterable[T], nombre_de: Callable[[T], str | None]) -> T | None:
    """El único candidato cuyo nombre es el de `nombre`: por la clave exacta y, si ninguno, por `mismo_nombre`."""
    lista = list(candidatos)
    clave = clave_nombre(nombre)
    if clave:
        exactos = [c for c in lista if clave_nombre(nombre_de(c)) == clave]
        if exactos:
            return exactos[0] if len(exactos) == 1 else None
    parecidos = [c for c in lista if mismo_nombre(nombre, nombre_de(c))]
    return parecidos[0] if len(parecidos) == 1 else None
