"""tests/test_facetas.py — el motor común de filtros del servidor (tiqsi/facetas.py): la misma semántica que
web/src/facetas.ts (Y entre filtros, O dentro, conteos que excluyen la propia faceta, distintos por id, sin dato ≠ 0)."""
from tiqsi import consolidados as c
from tiqsi import facetas as fc

F = [
    {"clave": "estado", "etiqueta": "Estado (MEF)", "tipo": "categoria", "orden": ["Activo", "Desactivado temporal", "Cerrado"]},
    {"clave": "departamento", "etiqueta": "Departamento", "tipo": "categoria"},
    {"clave": "provincia", "etiqueta": "Provincia", "tipo": "categoria", "padre": "departamento"},
    {"clave": "pim", "etiqueta": "PIM", "tipo": "rango", "formato": "monto"},
    {"clave": "viable", "etiqueta": "Viabilidad", "tipo": "fecha"},
    {"clave": "cui", "etiqueta": "CUI", "tipo": "codigos"},
]
R = [
    {"_id": 1, "estado": "Activo", "departamento": "Ayacucho", "provincia": "Huamanga", "pim": "S/ 3,659,753.00", "viable": "2020-11-22", "cui": "2502788"},
    {"_id": 2, "estado": "Activo", "departamento": "Ayacucho", "provincia": "Lucanas", "pim": 0, "viable": "2017-03-17", "cui": "2325712"},
    {"_id": 3, "estado": "Desactivado temporal", "departamento": "Ayacucho", "provincia": "Parinacochas", "pim": None, "viable": "", "cui": "2333003"},
    {"_id": 4, "estado": "Activo", "departamento": "Junín", "provincia": "Jauja", "pim": "911,793", "viable": "2023-01-05", "cui": "2497895"},
    {"_id": 4, "estado": "Activo", "departamento": "Junín", "provincia": "Jauja", "pim": "911,793", "viable": "2023-01-05", "cui": "2497895"},
    {"_id": 5, "estado": "", "departamento": "Ayacucho", "provincia": "Huamanga", "pim": None, "viable": None, "cui": "2160012"},
]


def test_y_entre_filtros_o_dentro_y_distintos():
    sel = {"estado": {"valores": ["Activo", "Desactivado temporal"]}, "departamento": {"valores": ["Ayacucho"]}}
    assert [r["_id"] for r in fc.filtrar(R, F, sel)] == [1, 2, 3]
    assert fc.distintos(fc.filtrar(R, F, {"estado": {"valores": ["Activo"]}})) == 3


def test_conteos_dependientes_y_universo():
    sel = {"estado": {"valores": ["Activo"]}, "departamento": {"valores": ["Ayacucho"]}}
    assert fc.opciones(R, F, sel, F[0]) == [{"valor": "Activo", "cuenta": 2}, {"valor": "Desactivado temporal", "cuenta": 1}, {"valor": "", "cuenta": 1}]
    assert fc.opciones(R, F, sel, F[1]) == [{"valor": "Ayacucho", "cuenta": 2}, {"valor": "Junín", "cuenta": 1}]
    assert [o["cuenta"] for o in fc.opciones(R, F, sel, F[0], universo=True)] == [3, 1, 1]
    assert fc.opciones(R, F, {"departamento": {"valores": ["Junín"]}}, F[2]) == [{"valor": "Jauja", "cuenta": 1}]


def test_rangos_fechas_y_codigos():
    assert [r["_id"] for r in fc.filtrar(R, F, {"pim": {"min": 0, "max": 1_000_000}})] == [2, 4, 4]
    assert [r["_id"] for r in fc.filtrar(R, F, {"pim": {"min": 1_000_000, "sinDato": True}})] == [1, 3, 5]
    assert fc.rango_de(R, "pim") == {"min": 0.0, "max": 3659753.0, "con_dato": 4, "sin_dato": 2}
    assert [r["_id"] for r in fc.filtrar(R, F, {"viable": {"desde": "2020-01-01"}})] == [1, 4, 4]
    assert [r["_id"] for r in fc.filtrar(R, F, {"cui": {"codigos": ["2502788", " 2333003 "]}})] == [1, 3]
    t = fc.contar(R, F, {"estado": {"valores": ["Activo"]}})
    assert (t["total"], t["quedan"]) == (5, 3) and t["facetas"]["pim"]["rango"]["max"] == 3659753.0


def test_las_facetas_de_una_fuente_segun_el_tipo_de_cada_campo():
    fuente = c.Fuente(clave="casos", nombre="Casos", modulo="recibidos", enlaces={"clave": "cui"},
                      campos=(c.Campo("clave", "CUI"), c.Campo("estado", "Estado"), c.Campo("pim", "PIM", "monto"),
                              c.Campo("viable", "Viabilidad", "fecha"), c.Campo("titulo", "Título", agrupable=False),
                              c.Campo("nota", "Nota", filtrable=False)))
    tipos = {f["clave"]: f["tipo"] for f in fc.facetas_de(fuente)}
    assert tipos == {"clave": "codigos", "estado": "categoria", "pim": "rango", "viable": "fecha"}


def test_describir_lo_elegido():
    sel = {"estado": {"valores": ["Activo", ""]}, "pim": {"min": 0, "max": 1_000_000, "sinDato": True}, "cui": {"codigos": ["1"]},
           "viable": {"desde": "2020-01-01"}}
    assert fc.describir(F, sel) == ("Estado (MEF): Activo, (sin dato) · PIM: de S/ 0 a S/ 1,000,000 o sin dato · Viabilidad: desde el "
                                    "2020-01-01 · CUI: 1 código")


def test_el_catalogo_de_la_fuente_va_primero_con_su_grupo_y_seccion_aunque_no_se_muestre():
    """2026-11-12: el panel de filtros es uno solo; el catálogo de la fuente (los nombres oficiales) se ofrece siempre,
    en su orden, con su grupo y su sección; los demás campos, solo si se muestran y en el grupo de su tipo."""
    fuente = c.Fuente(clave="casos", nombre="Casos", modulo="recibidos", facetas=("estado", "opmi", "pim", "provincia"), campos=(
        c.Campo("titulo", "Título", agrupable=False), c.Campo("semaforo", "Semáforo"),
        c.Campo("pim", "PIM del año", "monto", grupo="Ejecución Financiera", seccion="I. INFORMACIÓN FINANCIERA (S/)"),
        c.Campo("opmi", "OPMI (MEF)", grupo="Datos Generales", seccion="I. INSTITUCIONALIDAD", etiqueta_filtro="OPMI"),
        c.Campo("estado", "Estado de la inversión", grupo="Datos Generales", orden=("Activo", "Desactivado temporal")),
        c.Campo("departamento", "Departamento", grupo="Lugar"),
        c.Campo("provincia", "Provincia", grupo="Lugar", padre="departamento"),
    ))
    assert fuente.errores() == []
    filas = [{"_id": 1, "estado": "Desactivado temporal", "opmi": "A", "pim": 10, "semaforo": "verde", "departamento": "X", "provincia": "P"},
             {"_id": 2, "estado": "Activo", "opmi": "B", "pim": None, "semaforo": "rojo", "departamento": "X", "provincia": "Q"}]
    fs = fc.facetas_de(fuente, filas, claves=["titulo", "semaforo"])
    assert [f["clave"] for f in fs] == ["estado", "opmi", "pim", "provincia", "semaforo"]
    por = {f["clave"]: f for f in fs}
    assert por["opmi"]["grupo"] == "Datos Generales" and por["opmi"]["seccion"] == "I. INSTITUCIONALIDAD" and por["opmi"]["etiqueta"] == "OPMI"
    assert "seccion" not in por["estado"] and por["estado"]["orden"] == ["Activo", "Desactivado temporal"]
    assert por["pim"]["seccion"] == "I. INFORMACIÓN FINANCIERA (S/)" and por["pim"]["tipo"] == "rango"
    assert por["provincia"]["padre"] == "departamento"
    assert por["semaforo"]["grupo"] == "Datos"  # fuera del catálogo: el grupo de su tipo
    opciones = fc.opciones(filas, fs, {}, por["estado"])
    assert [o["valor"] for o in opciones] == ["Activo", "Desactivado temporal"]
    # El catálogo viaja con la fuente y vuelve igual.
    assert c.Fuente.desde_dict(fuente.como_dict()) == fuente
    mala = c.Fuente(clave="x", nombre="X", modulo="m", facetas=("nada",), campos=(c.Campo("a", "A", padre="b"),))
    assert len(mala.errores()) == 2
