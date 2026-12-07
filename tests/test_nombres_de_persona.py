"""tests/test_nombres_de_persona.py — los criterios comunes para comparar nombres de persona (2026-11-12). Datos inventados."""
from tiqsi import nombres_de_persona as n


def test_plano_y_clave():
    assert n.plano("  José  PÉREZ-Ñañez ") == "jose perez nanez"
    assert n.clave_nombre("Pérez Quispe, Juan") == n.clave_nombre("juan perez QUISPE") == "juan perez quispe"
    assert n.clave_nombre("Ana") == "" and n.clave_nombre("") == ""


def test_mismo_nombre_tolera_orden_tildes_y_alguna_palabra():
    assert n.mismo_nombre("Cavero Cárdenas Jans Erik", "Jans Erik Cavero Cardenas")
    assert n.mismo_nombre("Jans Cavero", "Jans Erik Cavero Cárdenas")
    assert not n.mismo_nombre("Ana Quispe", "Luis Quispe") and not n.mismo_nombre("", "Ana Quispe")
    assert not n.mismo_nombre("Ana", "Ana Quispe")   # una palabra no basta


def test_casar_solo_si_es_uno():
    gente = [{"id": 1, "nombre": "Ana María Quispe Rojas"}, {"id": 2, "nombre": "Luis Pérez Huamán"}, {"id": 3, "nombre": "Luis Pérez Soto"}]
    de = lambda g: g["nombre"]  # noqa: E731
    assert n.casar("QUISPE ROJAS, Ana María", gente, de)["id"] == 1     # clave exacta
    assert n.casar("Ana Quispe", gente, de)["id"] == 1                  # tolerante
    assert n.casar("Luis Pérez", gente, de) is None                     # dos: no se adivina
    assert n.casar("Luis Pérez Soto", gente, de)["id"] == 3             # la clave exacta desempata
    assert n.casar("", gente, de) is None and n.casar("Ana Quispe", [], de) is None
