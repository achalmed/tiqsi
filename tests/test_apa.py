"""tests/test_apa.py — la fuente como referencia APA 7 (2026-11-14): las formas con que los paquetes de datafw escriben su
fuente llegan a «Autor. (Año). Título [Conjunto de datos]. URL». Los mismos casos prueba la web en web/pruebas/apa.test.ts."""
from tiqsi import apa

CASOS = [
    ("Ministerio de Economía y Finanzas (2026). Consulta Amigable: consulta de ejecución del gasto (SIAF). Nota.",
     "https://apps5.mineco.gob.pe/transparencia/mensual/", None,
     "Ministerio de Economía y Finanzas. (2026). Consulta Amigable: consulta de ejecución del gasto (SIAF) [Conjunto de "
     "datos]. Nota. https://apps5.mineco.gob.pe/transparencia/mensual/"),
    ("Instituto Nacional de Estadística e Informática. Encuesta Nacional de Hogares (ENAHO), 2014-2025, microdatos",
     "https://proyectos.inei.gob.pe/microdatos/", 2026,
     "Instituto Nacional de Estadística e Informática. (2026). Encuesta Nacional de Hogares (ENAHO), 2014-2025, microdatos "
     "[Conjunto de datos]. https://proyectos.inei.gob.pe/microdatos/"),
    ("MEF — SIAF, volcados anuales de ejecución del gasto (datos abiertos), 2009-2024", "", 2025,
     "Ministerio de Economía y Finanzas. (2025). SIAF, volcados anuales de ejecución del gasto (datos abiertos), 2009-2024 "
     "[Conjunto de datos]."),
    ("BCRP, BCRPData, serie PN07845NM: Tasas de interés activas - MN - Consumo", "https://u", 2026,
     "Banco Central de Reserva del Perú. (2026). Tasas de interés activas: MN - Consumo (Serie PN07845NM) [Conjunto de "
     "datos]. BCRPData. https://u"),
    ("Banco Mundial, WDI SL.UEM.TOTL.ZS: Unemployment, total", "", None,
     "Banco Mundial. (s. f.). WDI SL.UEM.TOTL.ZS: Unemployment, total [Conjunto de datos]."),
    ("Cálculo sobre INEI, pobreza monetaria", "", None, "Cálculo sobre INEI, pobreza monetaria [Conjunto de datos]. (s. f.)."),
]


def test_las_formas_de_los_paquetes_llegan_a_apa():
    for fuente, url, anio, esperada in CASOS:
        assert apa.referencia(fuente, url, anio) == esperada, fuente


def test_la_cursiva_marca_solo_el_titulo():
    p = apa.partes("INEI (2026). Perú: evolución de la pobreza monetaria 2016-2025. Informe técnico.")
    assert p["autor"] == "Instituto Nacional de Estadística e Informática" and p["anio"] == "2026"
    assert apa.texto(p, ("<i>", "</i>")) == ("Instituto Nacional de Estadística e Informática. (2026). <i>Perú: evolución "
                                             "de la pobreza monetaria 2016-2025</i> [Conjunto de datos]. Informe técnico.")
    assert apa.referencia("") == ""


def test_cursiva_del_titulo_para_el_chat():
    """El chat y Telegram marcan el título con _…_ (2026-11-14); sin marca, la cita queda en texto llano."""
    from qhawana.coyuntura import cita_texto
    ind = {"cita": {"autor": "Banco Central de Reserva del Perú", "anio": "2026", "titulo": "Tasa de referencia",
                    "descripcion": "(Serie PD12301MD) [Conjunto de datos]", "base": "BCRPData",
                    "recuperado": "14 de noviembre de 2026", "url": "https://x.pe/s", "texto": "llano"}}
    assert cita_texto(ind) == "llano"
    assert cita_texto(ind, ("_", "_")) == ("Banco Central de Reserva del Perú. (2026). _Tasa de referencia_ (Serie PD12301MD) "
                                           "[Conjunto de datos]. BCRPData. Recuperado el 14 de noviembre de 2026, de https://x.pe/s")


def test_una_norma_peruana_como_en_yachay():
    assert apa.referencia_norma("Ley N.° 27506", "Ley de Canon", 2001, "2001-07-10") == \
        "Ley N.° 27506, Ley de Canon. (2001). Diario Oficial El Peruano, 10 de julio de 2001."
    assert apa.referencia_norma("Decreto Supremo N.° 007-2013-EF", "", None, "2013-01-01", "", ("_", "_")) == \
        "Decreto Supremo N.° 007-2013-EF. (2013). _Diario Oficial El Peruano_."   # el 1 de enero no se escribe


def test_una_noticia_con_y_sin_autor():
    assert apa.referencia_noticia("Congreso aprueba la ley", "La República", "2026-11-16", "", "https://larepublica.pe/x") == \
        "Congreso aprueba la ley. (2026, 16 de noviembre). La República. https://larepublica.pe/x"
    assert apa.referencia_noticia("Congreso aprueba la ley", "Andina", "2026-11-16", "Pérez, J.", "", ("_", "_")) == \
        "Pérez, J. (2026, 16 de noviembre). Congreso aprueba la ley. _Andina_."


def test_una_pagina_con_autor_institucional():
    assert apa.referencia_pagina("Consulta de inversiones (SSI)", "MEF", "", "", "https://ofi5.mef.gob.pe/ssi/", 2026) == \
        "Ministerio de Economía y Finanzas. (2026). Consulta de inversiones (SSI). https://ofi5.mef.gob.pe/ssi/"
    assert apa.referencia_pagina("Directorio Nacional de Municipalidades", "", "", "INEI", "", None) == \
        "Directorio Nacional de Municipalidades. (s. f.). INEI."


def test_parece_apa_lo_escrito_a_mano():
    assert apa.parece_apa(apa.EJEMPLO)
    assert apa.parece_apa("Elaboración propia con datos de Ministerio de Economía y Finanzas. (2026). Consulta Amigable [Conjunto de datos].")
    assert apa.parece_apa("Pérez, J. (2026, 16 de noviembre). Titular. La República.")
    assert not apa.parece_apa("INEI, Censo Nacional Agropecuario 2012. Elaboración propia.")
    assert not apa.parece_apa("MEF")
    assert not apa.parece_apa("")


def test_sin_autor_el_titulo_va_primero_y_la_fecha_despues():
    p = apa.partes("Encuesta de ejemplo", "", 2025)
    assert apa.texto(p) == "Encuesta de ejemplo [Conjunto de datos]. (2025)."
    assert apa.autor_institucional("INEI") == "Instituto Nacional de Estadística e Informática"


def test_lo_propio_no_se_cita():
    assert apa.parece_apa("Elaboración propia.") and apa.parece_apa("Fotografía propia")
    assert not apa.parece_apa("Elaboración propia con datos del INEI")
