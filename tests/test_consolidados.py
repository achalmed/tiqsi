"""tests/test_consolidados.py — el motor puro de los consolidados (tiqsi/consolidados.py): valores, filtros, orden,
grupos, cruce, indicadores con faltantes, la ejecución entera y las sugerencias deterministas."""
import pytest

from tiqsi import consolidados as c

FUENTE = c.Fuente(
    clave="casos", nombre="Fichas de caso", modulo="recibidos", objeto="caso", ruta="/recibidos?vista=casos&caso={_id}",
    campos=(c.Campo("clave", "CUI"), c.Campo("titulo", "Proyecto"), c.Campo("distrito", "Distrito"), c.Campo("provincia", "Provincia"),
            c.Campo("monto", "Monto", "monto"), c.Campo("fecha", "Fecha", "fecha"), c.Campo("cui", "CUI (lista)", "lista"),
            c.Campo("abierto", "Abierto", "booleano"), c.Campo("responsable_id", "Responsable", "usuario")),
    enlaces={"clave": "cui", "distrito": "distrito"}, predeterminadas=("clave", "titulo", "monto"), orden="-monto",
)
FILAS = [
    {"_id": 1, "_procedencia": "ficha de caso 1", "clave": "2628243", "titulo": "I. E. Faustino Sánchez Carrión", "distrito": "San Juan Bautista",
     "provincia": "Huamanga", "monto": "S/ 27,165,634.16", "fecha": "2026-11-08", "cui": ["2628243"], "abierto": True},
    {"_id": 2, "_procedencia": "ficha de caso 2", "clave": "2198272", "titulo": "I. E. San Juan", "distrito": "San Juan Bautista",
     "provincia": "Huamanga", "monto": "S/ 67,959,905.41", "fecha": "2026-10-02", "cui": ["2198272"], "abierto": True},
    {"_id": 3, "_procedencia": "ficha de caso 3", "clave": "2726509", "titulo": "Puente San Juan de la Frontera", "distrito": "Tambillo",
     "provincia": "Huamanga", "monto": None, "fecha": "2026-10-20", "cui": [], "abierto": False},
    {"_id": 4, "_procedencia": "consulta del MEF 2026-11-07", "clave": "2519786", "titulo": "Parque de Pichiwillca", "distrito": "Samugari",
     "provincia": "La Mar", "monto": 1268668.52, "fecha": "", "cui": ["2519786", "2519607"], "abierto": True},
]


def test_numero_de_lee_lo_que_escribe_la_gente():
    assert c.numero_de("S/ 27,165,634.16") == 27165634.16
    assert c.numero_de("27.165.634,16") == 27165634.16
    assert c.numero_de("1 234") == 1234.0
    assert c.numero_de("1.234") == 1234.0
    assert c.numero_de("35,5 %") == 35.5
    assert c.numero_de("0.0 %") == 0.0
    assert c.numero_de(12) == 12.0 and c.numero_de(None) is None and c.numero_de("sin dato") is None and c.numero_de(True) is None


def test_texto_de_y_vacio():
    assert c.texto_de(["a", None, "b"]) == "a; b" and c.texto_de(True) == "Sí" and c.texto_de(None) == ""
    assert c.vacio([]) and c.vacio("") and c.vacio(None) and not c.vacio(0) and not c.vacio(False)


def test_la_fuente_se_valida_y_viaja_como_dict():
    assert FUENTE.errores() == []
    mala = c.Fuente(clave="Mala clave", nombre="", modulo="x", campos=(c.Campo("a", "A", "raro"), c.Campo("a", "A")), enlaces={"z": "cui"})
    e = mala.errores()
    assert any("minúsculas" in x for x in e) and any("tipo «raro»" in x for x in e) and any("repetido" in x for x in e) and any("enlace «z»" in x for x in e)
    otra = c.Fuente.desde_dict(FUENTE.como_dict())
    assert otra == FUENTE


def test_filtros_igual_contiene_en_vacio_y_listas():
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "distrito", "op": "igual", "valor": "san juan bautista"}], FUENTE)] == [1, 2]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "titulo", "op": "contiene", "valor": "SAN JUAN"}], FUENTE)] == [2, 3]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "distrito", "op": "en", "valor": "Tambillo, Samugari"}], FUENTE)] == [3, 4]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "monto", "op": "vacio"}], FUENTE)] == [3]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "cui", "op": "igual", "valor": "2519607"}], FUENTE)] == [4]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "abierto", "op": "igual", "valor": "no"}], FUENTE)] == [3]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "distrito", "op": "no_contiene", "valor": "san"}], FUENTE)] == [3, 4]


def test_filtros_numericos_y_de_fecha():
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "monto", "op": "mayor_igual", "valor": "S/ 20,000,000"}], FUENTE)] == [1, 2]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "monto", "op": "entre", "valor": [1000000, 2000000]}], FUENTE)] == [4]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "fecha", "op": "mayor_igual", "valor": "2026-10-15"}], FUENTE)] == [1, 3]
    assert [f["_id"] for f in c.filtrar(FILAS, [{"campo": "fecha", "op": "entre", "valor": ["2026-10-01", "2026-10-31"]}], FUENTE)] == [2, 3]
    # Un filtro sobre un campo que no existe o con operador desconocido no recorta nada: `validar` lo avisa.
    assert len(c.filtrar(FILAS, [{"campo": "nada", "op": "igual", "valor": "x"}], FUENTE)) == 4
    assert len(c.filtrar(FILAS, [{"campo": "monto", "op": "raro", "valor": "x"}], FUENTE)) == 4


def test_describir_filtros():
    t = c.describir_filtros([{"campo": "distrito", "op": "igual", "valor": "Tambillo"}, {"campo": "monto", "op": "vacio"},
                             {"campo": "fecha", "op": "entre", "valor": ["2026-01-01", "2026-12-31"]}], FUENTE)
    assert t == "Distrito es Tambillo · Monto sin dato · Fecha entre 2026-01-01 y 2026-12-31"


def test_ordenar_por_numero_y_texto_con_vacios_al_final():
    asc = c.ordenar(FILAS, [{"campo": "monto"}], FUENTE)
    assert [f["_id"] for f in asc] == [4, 1, 2, 3]
    desc = c.ordenar(FILAS, [{"campo": "monto", "descendente": True}], FUENTE)
    assert [f["_id"] for f in desc] == [2, 1, 4, 3]
    por_texto = c.ordenar(FILAS, [{"campo": "distrito"}, {"campo": "titulo"}], FUENTE)
    assert [f["_id"] for f in por_texto] == [4, 1, 2, 3]


def test_agrupar_cuenta_suma_y_marca_lo_vacio():
    g = c.agrupar(FILAS, "distrito", FUENTE, sumar=["monto"])
    assert g[0] == {"valor": "San Juan Bautista", "etiqueta": "San Juan Bautista", "total": 2, "sumas": {"monto": 95125539.57},
                    "promedios": {"monto": 47562769.78}, "faltantes": {"monto": 0}}
    tambillo = next(x for x in g if x["valor"] == "Tambillo")
    assert tambillo["sumas"] == {"monto": 0} and tambillo["promedios"] == {"monto": None} and tambillo["faltantes"] == {"monto": 1}
    assert {x["valor"] for x in g} == {"San Juan Bautista", "Tambillo", "Samugari"}
    por_mes = c.agrupar(FILAS, "fecha", FUENTE, granularidad="mes")
    assert [x["valor"] for x in por_mes] == ["2026-10", "2026-11", c.SIN_DATO]
    assert por_mes[0]["total"] == 2
    por_cui = c.agrupar(FILAS, "cui", FUENTE)
    assert sum(x["total"] for x in por_cui) == 5 and any(x["valor"] == c.SIN_DATO for x in por_cui)
    assert [x["valor"] for x in c.agrupar(FILAS, "fecha", FUENTE, granularidad="trimestre")][:1] == ["2026-T4"]


def test_cruzar():
    cr = c.cruzar(FILAS, "provincia", "abierto", FUENTE)
    assert [f["valor"] for f in cr["filas"]] == ["Huamanga", "La Mar"]
    assert cr["celdas"]["Huamanga"] == {"Sí": 2, "No": 1} and cr["totales_columnas"]["Sí"] == 3


def test_indicadores_con_faltantes_y_procedencias():
    i = c.indicadores(FILAS, FUENTE, ["monto", "fecha", "titulo"])
    assert i["total"] == 4 and i["faltantes"] == {"monto": 1, "fecha": 1}
    assert i["numericos"]["monto"]["con_dato"] == 3 and i["numericos"]["monto"]["suma"] == 96394208.09
    assert i["procedencias"] == {"ficha de caso 1": 1, "ficha de caso 2": 1, "ficha de caso 3": 1, "consulta del MEF 2026-11-07": 1}


def test_ejecutar_entero():
    r = c.ejecutar(FUENTE, FILAS, {"columnas": ["clave", "titulo", "monto", "cui"], "filtros": [{"campo": "provincia", "op": "igual", "valor": "Huamanga"}],
                                   "agrupar": {"campo": "distrito", "sumar": ["monto"]}, "cruce": {"filas": "distrito", "columnas": "abierto"}})
    assert r["total"] == 3 and r["errores"] == [] and not r["recortado"]
    assert [x["clave"] for x in r["columnas"]] == ["clave", "titulo", "monto", "cui"]
    # El orden por defecto de la fuente («-monto»): el mayor primero; el monto sale como número; la lista unida; lo vacío, None.
    assert r["filas"][0] == ["2198272", "I. E. San Juan", 67959905.41, "2198272"]
    assert r["filas"][2] == ["2726509", "Puente San Juan de la Frontera", None, None]
    assert r["enlaces"][0] == "/recibidos?vista=casos&caso=2" and r["procedencias"][0] == "ficha de caso 2"
    assert r["grupos"]["items"][0]["valor"] == "San Juan Bautista" and r["grupos"]["sumar"] == ["monto"]
    assert r["cruce"]["celdas"]["Tambillo"] == {"No": 1}
    assert r["indicadores"]["faltantes"] == {"monto": 1, "cui": 1}
    assert r["filtros_texto"] == "Provincia es Huamanga"


def test_ejecutar_recorta_y_valida():
    r = c.ejecutar(FUENTE, FILAS, {"limite": 2, "columnas": ["clave", "nada"], "filtros": [{"campo": "otra", "op": "igual", "valor": 1}],
                                   "agrupar": {"campo": "titulo", "sumar": ["titulo"]}})
    assert r["total"] == 4 and r["recortado"] and len(r["filas"]) == 2
    assert any("«nada»" in e for e in r["errores"]) and any("«otra»" in e for e in r["errores"]) and any("no se puede sumar" in e for e in r["errores"])


def test_normalizar_config_toma_lo_predeterminado():
    cfg = c.normalizar_config({}, FUENTE)
    assert cfg["columnas"] == ["clave", "titulo", "monto"] and cfg["orden"] == [{"campo": "monto", "descendente": True}]
    assert cfg["limite"] == 500 and cfg["agrupar"] is None and cfg["cruce"] is None
    assert c.normalizar_config({"limite": 99999}, FUENTE)["limite"] == c.LIMITE_FILAS


def test_enlaces_y_fuentes_con():
    assert c.enlace_de({"_id": 7}, FUENTE) == "/recibidos?vista=casos&caso=7"
    assert c.enlace_de({"_id": 7, "_enlace": "/otra"}, FUENTE) == "/otra"
    otra = c.Fuente(clave="recibidos", nombre="Recibidos", modulo="recibidos", campos=(c.Campo("cui", "CUI", "lista"),), enlaces={"cui": "cui"})
    assert [f.clave for f in c.fuentes_con([FUENTE, otra], "cui")] == ["casos", "recibidos"]
    assert c.filtro_de_enlace(otra, "cui", "2519492") == {"campo": "cui", "op": "igual", "valor": "2519492", "identificador": "cui"}


def test_el_numero_de_un_proyecto_de_ley_en_su_forma_canonica():
    for escrito in ("12345/2024-CR", "012345/2024-CR", "12345-2024", "Proyecto de Ley N.º 12345/2024-CR", "PL 12345 / 2024"):
        assert c.numero_pl(escrito) == "12345-2024", escrito
    assert c.numero_pl("00123/2021-CR") == "123-2021"
    for sin in ("12345", "", None, "PL-2026-003"):     # sin año (o un código interno) no es un número de PL
        assert c.numero_pl(sin) == "", sin
    assert c.comparable("pl", "1234/2025-CR") == c.comparable("pl", "1234-2025")
    assert c.comparable("entidad", " Municipalidad ÁNDES ") == "municipalidad andes"


def test_el_expediente_por_proyecto_de_ley_cruza_las_tres_grafias():
    mesa = c.Fuente(clave="recibidos", nombre="Recibidos", modulo="recibidos", campos=(c.Campo("pl", "PL", "lista"),), enlaces={"pl": "pl"})
    congreso = c.Fuente(clave="congreso", nombre="Congreso", modulo="inteligencia", campos=(c.Campo("numero", "Número"),), enlaces={"numero": "pl"})
    despacho = c.Fuente(clave="proyectos", nombre="Proyectos", modulo="proyectos",
                        campos=(c.Campo("codigo", "Código"), c.Campo("numero_oficial", "Número oficial")),
                        enlaces={"codigo": "pl", "numero_oficial": "pl"})
    filas_mesa = [{"_id": "1", "pl": ["1234-2025", "999-2024"]}, {"_id": "2", "pl": ["77-2025"]}]
    filas_congreso = [{"_id": "a", "numero": "01234/2025-CR"}, {"_id": "b", "numero": "1235/2025-CR"}]
    filas_despacho = [{"_id": "x", "codigo": "PL-2025-007", "numero_oficial": "Proyecto de Ley N.º 1234/2025-CR"},
                      {"_id": "y", "codigo": "PL-2025-008", "numero_oficial": ""}]
    valor = "1234/2025-CR"
    assert [x["_id"] for x in c.filtrar(filas_mesa, [c.filtro_de_enlace(mesa, "pl", valor)], mesa)] == ["1"]
    assert [x["_id"] for x in c.filtrar(filas_congreso, [c.filtro_de_enlace(congreso, "numero", valor)], congreso)] == ["a"]
    assert [x["_id"] for x in c.filtrar(filas_despacho, [c.filtro_de_enlace(despacho, "numero_oficial", valor)], despacho)] == ["x"]
    # Un valor sin número de PL no trae nada (antes, por texto, tampoco cruzaba nada útil).
    assert c.filtrar(filas_congreso, [c.filtro_de_enlace(congreso, "numero", "sin número")], congreso) == []
    # El filtro que escribe una persona sigue siendo por texto.
    assert [x["_id"] for x in c.filtrar(filas_congreso, [{"campo": "numero", "op": "igual", "valor": "1235/2025-CR"}], congreso)] == ["b"]


def test_sugerir_es_determinista_y_sin_inventos():
    otra = c.Fuente(clave="recibidos", nombre="Recibidos", modulo="recibidos", objeto="recibido",
                    campos=(c.Campo("cui", "CUI", "lista"), c.Campo("entidad", "Entidad")), enlaces={"cui": "cui"})
    filas_otra = [{"cui": ["2628243"], "entidad": "UGEL"}, {"cui": [], "entidad": "GORE"}]
    s = c.sugerir([(FUENTE, FILAS), (otra, filas_otra), (c.Fuente(clave="vacia", nombre="Vacía", modulo="x", campos=(c.Campo("a", "A"),)), [])])
    titulos = [x["titulo"] for x in s]
    exp = next(x for x in s if x["titulo"] == "Expediente consolidado por cui")
    assert exp["configuracion"] == {"expediente": "cui"} and "Fichas de caso, Recibidos" in exp["motivo"]
    assert "Fichas de caso por distrito" in titulos and "Recibidos por entidad" in titulos
    assert not any("Vacía" in t for t in titulos)
    por_distrito = next(x for x in s if x["titulo"] == "Fichas de caso por distrito")
    assert por_distrito["configuracion"]["agrupar"] == {"campo": "distrito", "granularidad": "", "sumar": ["monto"]}
    assert s == c.sugerir([(FUENTE, FILAS), (otra, filas_otra)])


@pytest.mark.parametrize("valor,gran,esperado", [("2026-11-08", "mes", "2026-11"), ("2026-11-08T10:00", "anio", "2026"),
                                                  ("2026-05-02", "trimestre", "2026-T2"), ("", "mes", ""), ("ayer", "mes", "ayer")])
def test_granular(valor, gran, esperado):
    assert c.granular(valor, gran) == esperado


def test_agregados_se_ven_aunque_no_cumplan_los_filtros():
    cfg = {"fuente": "casos", "filtros": [{"campo": "provincia", "op": "igual", "valor": "La Mar"}], "agregados": ["2", 2, "99", ""]}
    r = c.ejecutar(FUENTE, FILAS, cfg)
    assert r["configuracion"]["agregados"] == ["2", "99"]          # sin repetidos ni vacíos; un id que no existe se ignora
    assert sorted(r["ids"]) == ["2", "4"] and r["total"] == 2 and r["fuera_de_filtros"] == ["2"]
    # Uno que ya pasaba los filtros no se repite.
    assert c.ejecutar(FUENTE, FILAS, {**cfg, "agregados": ["4"]})["ids"] == ["4"]


def test_orden_manual_reparte_los_puestos_de_lo_ordenado():
    # Orden automático por monto descendente: 2, 1, 4, 3 (el vacío al final).
    assert c.ejecutar(FUENTE, FILAS, {"fuente": "casos"})["ids"] == ["2", "1", "4", "3"]
    # La persona ordenó 4 antes que 2 y que 1: esos tres se reparten sus puestos; el 3 (no ordenado) sigue último.
    assert c.ejecutar(FUENTE, FILAS, {"fuente": "casos", "orden_manual": ["4", "2", "1"]})["ids"] == ["4", "2", "1", "3"]
    # Lo que llega después (aquí el 1, no ordenado) queda en su puesto automático, entre los ordenados.
    assert c.ejecutar(FUENTE, FILAS, {"fuente": "casos", "orden_manual": ["3", "4", "2"]})["ids"] == ["3", "1", "4", "2"]
    assert c.con_orden_manual([], ["1"]) == [] and c.con_orden_manual(FILAS, []) == FILAS


def test_la_fuente_dice_que_se_puede_agregar():
    f = c.Fuente.desde_dict({**FUENTE.como_dict(), "agregar": "CUI"})
    assert f.agregar == "CUI" and f.como_dict()["agregar"] == "CUI" and FUENTE.como_dict()["agregar"] == ""


def test_ejecutar_con_facetas_filtra_cuenta_y_lo_dice():
    """Fase 3 del plan de los filtros (2026-11-10): las facetas se aplican después de los filtros fijos; el resultado trae
    las de las columnas que se muestran (sin las que no sirven) y sus conteos, que no aplican la propia."""
    cfg = {"fuente": "casos", "columnas": ["clave", "provincia", "distrito", "monto", "responsable_id", "abierto"],
           "facetas": {"distrito": {"valores": ["San Juan Bautista", "Samugari"]}, "monto": {"min": 2_000_000}}}
    r = c.ejecutar(FUENTE, FILAS, cfg)
    assert r["ids"] == ["2", "1"] and r["total"] == 2
    assert {f["clave"]: f["tipo"] for f in r["facetas"]} == {"clave": "codigos", "provincia": "categoria", "distrito": "categoria",
                                                            "monto": "rango", "abierto": "categoria"}
    assert {f["grupo"] for f in r["facetas"]} == {"Identificación", "Datos", "Montos y cifras"}
    # Distrito cuenta con el monto (la otra faceta) y sin su propia elección: Tambillo no tiene monto, Samugari no llega.
    assert r["conteos"]["facetas"]["distrito"]["opciones"] == [{"valor": "Samugari", "cuenta": 0}, {"valor": "San Juan Bautista", "cuenta": 2},
                                                              {"valor": "Tambillo", "cuenta": 0}]
    assert (r["conteos"]["total"], r["conteos"]["quedan"]) == (4, 2)
    assert "Distrito: San Juan Bautista, Samugari" in r["filtros_texto"] and "Monto: desde S/ 2,000,000" in r["filtros_texto"]
    # Sin facetas, todo igual que antes.
    assert c.ejecutar(FUENTE, FILAS, {"fuente": "casos"})["total"] == 4


def test_el_cruce_suma_un_monto():
    r = c.cruzar(FILAS, "provincia", "abierto", FUENTE, sumar="monto")
    assert r["celdas"]["Huamanga"] == {"Sí": 2, "No": 1}
    assert r["sumas"]["Huamanga"] == {"Sí": 95125539.57, "No": 0}
    assert r["totales_sumas_filas"] == {"Huamanga": 95125539.57, "La Mar": 1268668.52}
    assert (r["suma_total"], r["sin_dato"]) == (96394208.09, 1)
    e = c.ejecutar(FUENTE, FILAS, {"fuente": "casos", "cruce": {"filas": "provincia", "columnas": "abierto", "sumar": "monto"}})
    assert e["cruce"]["etiqueta_sumar"] == "Monto" and e["cruce"]["suma_total"] == 96394208.09
    assert "no se puede sumar" in " ".join(c.validar({"cruce": {"filas": "provincia", "columnas": "abierto", "sumar": "titulo"}}, FUENTE))


def test_los_montos_de_un_periodo_no_se_suman_con_los_de_otro():
    """El PIM del año de 2019 y el de 2026 no se suman (2026-11-11): solo suma el periodo más reciente de lo filtrado, y
    se dice cuántas filas quedaron fuera."""
    fuente = c.Fuente("casos", "Fichas", "punku", campos=(
        c.Campo("pim", "PIM del año", "monto", periodo="anio"), c.Campo("anio", "Año fiscal", "numero"),
        c.Campo("provincia", "Provincia"), c.Campo("costo", "Costo", "monto")))
    filas = [{"_id": 1, "pim": "S/ 100.00", "anio": "2026", "provincia": "Huanta", "costo": 10},
             {"_id": 2, "pim": "S/ 50.00", "anio": "2026", "provincia": "Huamanga", "costo": 10},
             {"_id": 3, "pim": "S/ 900.00", "anio": "2019", "provincia": "Huanta", "costo": 10},
             {"_id": 4, "pim": "S/ 7.00", "provincia": "Huanta", "costo": 10},
             {"_id": 5, "anio": "2026", "provincia": "Huanta", "costo": 10}]
    ind = c.indicadores(filas, fuente, ["pim", "costo"])["numericos"]
    assert ind["pim"]["suma"] == 150 and ind["pim"]["con_dato"] == 2
    assert ind["pim"]["periodo"] == "2026" and ind["pim"]["de_otro_periodo"] == 2
    assert ind["costo"]["suma"] == 50 and "periodo" not in ind["costo"]
    grupos = {g["valor"]: g["sumas"]["pim"] for g in c.agrupar(filas, "provincia", fuente, sumar=["pim"])}
    assert grupos == {"Huanta": 100, "Huamanga": 50}
    cruce = c.cruzar(filas, "provincia", "anio", fuente, sumar="pim")
    assert cruce["suma_total"] == 150 and cruce["periodo"] == "2026"
    salida = c.ejecutar(fuente, filas, {"columnas": ["provincia", "pim"], "agrupar": {"campo": "provincia", "sumar": ["pim"]}})
    assert salida["grupos"]["periodos"] == {"pim": "2026"}


def test_el_cruce_muestra_hasta_su_limite_de_valores():
    """El Perú y sus 25 departamentos son 26 filas (2026-11-18): el cruce acepta un `limite` propio, hasta 60."""
    f = c.Fuente(clave="series", nombre="Series", modulo="m", objeto="cifra",
               campos=(c.Campo("territorio", "Territorio"), c.Campo("periodo", "Periodo", "fecha"), c.Campo("valor", "Cifra", "numero")))
    filas = [{"_id": f"{t}:{a}", "territorio": f"T{t:02d}", "periodo": str(a), "valor": 1.0} for t in range(30) for a in (2023, 2024)]
    base = {"cruce": {"filas": "territorio", "columnas": "periodo", "sumar": "valor"}}
    assert len(c.ejecutar(f, filas, base)["cruce"]["filas"]) == 25
    base["cruce"]["limite"] = 30
    assert len(c.ejecutar(f, filas, base)["cruce"]["filas"]) == 30
    base["cruce"]["limite"] = 500
    assert len(c.ejecutar(f, filas, base)["cruce"]["filas"]) == 30   # tope 60: aquí solo hay 30



def test_una_cifra_no_sumable_no_entra_en_los_indicadores_pero_si_en_el_cruce():
    """Una serie mezcla años y territorios (2026-11-18): su suma no dice nada; la del cruce, celda por celda, sí."""
    f = c.Fuente(clave="series", nombre="Series", modulo="m", objeto="cifra",
                 campos=(c.Campo("territorio", "Territorio"), c.Campo("periodo", "Periodo", "fecha"),
                         c.Campo("valor", "Cifra", "numero", sumable=False)))
    filas = [{"_id": "a", "territorio": "Perú", "periodo": "2024", "valor": 33.4}, {"_id": "b", "territorio": "Perú", "periodo": "2023", "valor": 31.5}]
    r = c.ejecutar(f, filas, {"columnas": ["territorio", "periodo", "valor"], "cruce": {"filas": "territorio", "columnas": "periodo", "sumar": "valor"}})
    assert "valor" not in r["indicadores"]["numericos"] and r["cruce"]["sumas"]["Perú"] == {"2023": 31.5, "2024": 33.4}
    assert c.Fuente.desde_dict({**f.como_dict(), "campos": [x.como_dict() for x in f.campos]}).campo("valor").sumable is False



def test_la_presentacion_viaja_con_la_configuracion():
    """El gráfico y el anexo de registros (2026-11-18) los lee el anfitrión: el motor solo los conserva."""
    g = {"tipo": "barras", "series": ["Perú"], "eje": "filas"}
    cfg = c.normalizar_config({"grafico": g, "anexo": True}, FUENTE)
    assert cfg["grafico"] == g and cfg["anexo"] is True
    assert c.normalizar_config({"grafico": {"series": []}}, FUENTE)["grafico"] is None   # sin tipo, no hay gráfico
    assert c.normalizar_config({}, FUENTE)["anexo"] is False


# --- 2026-11-19: el último periodo de cada serie, el catálogo de un campo y la presentación del cruce -------------------

SERIES = c.Fuente(
    clave="series", nombre="Series", modulo="prueba", objeto="cifra",
    campos=(c.Campo("clave", "Clave de la variable", agrupable=False, etiqueta_filtro="Variable", catalogo="variables", catalogo_grupo="tema"),
            c.Campo("nombre", "Variable"), c.Campo("territorio", "Territorio"),
            c.Campo("periodo", "Periodo", "fecha"), c.Campo("valor", "Cifra", "numero", sumable=False)),
    series=("clave", "territorio"), periodo="periodo",
)


def _cifras():
    filas = []
    datos = {("anemia", "Anemia"): {"Puno": {"2024": 50.0, "2025": 56.1}, "Ica": {"2024": 27.0, "2025": 25.9}, "Perú": {"2024": 33.0, "2025": 34.9}},
             ("pobreza", "Pobreza"): {"Puno": {"2023": 40.0, "2024": 37.5}, "Ica": {"2024": 4.5}, "Perú": {"2024": 25.7}},
             ("extrema", "Extrema"): {"Puno": {"2024": 11.8}, "Ica": {"2024": 0.2}, "Perú": {"2024": 4.7}}}
    for (k, n), terr in datos.items():
        for t, ps in terr.items():
            for p, v in ps.items():
                filas.append({"_id": f"{k}-{t}-{p}", "clave": k, "nombre": n, "territorio": t, "periodo": p, "valor": v})
    return filas


def test_el_ultimo_periodo_es_el_de_cada_serie():
    r = c.ejecutar(SERIES, _cifras(), {"filtros": [{"campo": "periodo", "op": "ultimo"}], "columnas": ["nombre", "territorio", "periodo", "valor"]})
    por = {(f[0], f[1]): f[2] for f in r["filas"]}
    assert por[("Anemia", "Puno")] == "2025" and por[("Pobreza", "Puno")] == "2024" and len(r["filas"]) == 9
    assert "el último disponible de cada serie" in r["filtros_texto"]
    # Sin series declaradas, el último de todo.
    assert {f["periodo"] for f in c.ultimos(_cifras(), "periodo")} == {"2025"}
    # El módulo que lee menos con los filtros no recorta por un filtro de conjunto.
    assert c.cumple({"periodo": "2020"}, {"campo": "periodo", "op": "ultimo"}, None)


def test_lo_elegido_de_un_catalogo_se_describe_por_su_nombre():
    f = {"campo": "clave", "op": "en", "valor": ["anemia"], "etiquetas": ["Anemia infantil"]}
    assert c.describir_filtros([f], SERIES) == "Variable es uno de Anemia infantil"
    d = SERIES.campo("clave").como_dict()
    assert d["catalogo"] == "variables" and d["catalogo_grupo"] == "tema"
    otra = c.Fuente.desde_dict(SERIES.como_dict())
    assert otra.series == ("clave", "territorio") and otra.periodo == "periodo" and otra.campo("clave").catalogo == "variables"
    assert not SERIES.errores()


def _cruce(**extra):
    cfg = {"filtros": [{"campo": "periodo", "op": "ultimo"}],
           "cruce": {"filas": "territorio", "columnas": "nombre", "sumar": "valor", **extra}}
    return c.ejecutar(SERIES, _cifras(), cfg)["cruce"]


def test_el_cruce_se_ordena_por_una_columna_con_la_referencia_fija():
    cr = _cruce(ordenar_por="Pobreza", descendente=True, referencia="Perú")
    assert [f["valor"] for f in cr["filas"]] == ["Perú", "Puno", "Ica"] and cr["filas"][0]["referencia"] and cr["referencia"] == "Perú"
    cr = _cruce(ordenar_por="Anemia", referencia="Perú", referencia_lugar="abajo")
    assert [f["valor"] for f in cr["filas"]] == ["Ica", "Puno", "Perú"]
    # Cada celda es una cifra que no se suma: el cruce lo dice (sin totales) y muestra hasta 60 filas por omisión.
    assert cr["cifras"] is True
    assert c._limite_cruce({}, SERIES.campo("valor")) == 60 and c._limite_cruce({}) == 25


def test_columnas_calculadas_del_cruce():
    cr = _cruce(calculadas=[{"nombre": "Pobreza no extrema", "op": "resta", "a": "Pobreza", "b": "Extrema"},
                            {"nombre": "Extrema / total", "op": "cociente", "a": "Extrema", "b": "Pobreza"},
                            {"nombre": "mal", "op": "resta", "a": "No existe", "b": "Pobreza"}],
                ordenar_por="Pobreza no extrema", descendente=True)
    assert cr["sumas"]["Puno"]["Pobreza no extrema"] == pytest.approx(25.7)
    assert cr["sumas"]["Ica"]["Extrema / total"] == pytest.approx(0.0444, abs=1e-4)
    assert [x["valor"] for x in cr["columnas"] if x.get("calculada")] == ["Pobreza no extrema", "Extrema / total"]
    assert [f["valor"] for f in cr["filas"]][0] == "Puno"
    assert c.calcular("variacion", 56.1, 50.0) == pytest.approx(12.2) and c.calcular("cociente", 1, 0) is None and c.calcular("resta", None, 1) is None
