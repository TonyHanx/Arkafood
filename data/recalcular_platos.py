#!/usr/bin/env python3
"""Recalcula los platos, valida la base de alimentos y exporta el JSON del seed.

Uso: python data/recalcular_platos.py [--check]
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent
CSV_ALIMENTOS = DATA_DIR / "alimentos_peru.csv"
CSV_RECETAS = DATA_DIR / "recetas_componentes.csv"
JSON_SALIDA = DATA_DIR / "alimentos_peru.json"

COLUMNAS = [
    "id",
    "nombre",
    "categoria",
    "estado",
    "kcal",
    "proteina_g",
    "carbohidratos_g",
    "grasa_g",
    "fibra_g",
    "alcohol_g",
    "porcion_desc",
    "porcion_g",
    "proteina_animal_pct",
    "grupo_proteina",
    "alto_en_proteina",
    "alias",
    "origen_dato",
    "notas",
]
NUTRIENTES = [
    "kcal",
    "proteina_g",
    "carbohidratos_g",
    "grasa_g",
    "fibra_g",
    "alcohol_g",
]

CATEGORIAS = [
    ("platos_fondo", "Platos de fondo"),
    ("entradas", "Entradas"),
    ("sopas", "Sopas y caldos"),
    ("sanguches_calle", "Sánguches y comida al paso"),
    ("cereales", "Cereales, panes y granos"),
    ("tuberculos", "Tubérculos, raíces y plátanos"),
    ("menestras", "Menestras y legumbres"),
    ("carnes_aves", "Carnes, aves y vísceras"),
    ("pescados_mariscos", "Pescados y mariscos"),
    ("huevos", "Huevos"),
    ("lacteos", "Lácteos"),
    ("verduras", "Verduras"),
    ("frutas", "Frutas"),
    ("frutos_secos_semillas", "Frutos secos y semillas"),
    ("grasas_aceites", "Aceites y grasas"),
    ("dulces_postres", "Dulces y postres"),
    ("snacks", "Snacks y galletas"),
    ("bebidas", "Bebidas"),
    ("condimentos_salsas", "Condimentos y salsas"),
    ("suplementos", "Suplementos"),
]
CATEGORIAS_ANIMALES = {"carnes_aves", "pescados_mariscos", "huevos", "lacteos"}
ESTADOS = {"crudo", "cocido", "frito", "preparado", "fresco", "procesado", "bebida"}
ORIGENES = {
    "referencia": "Valor típico de tablas de composición para ese alimento (aproximado).",
    "estimado": "Estimación a partir de productos o preparaciones similares; verificar.",
    "receta": "Calculado desde una receta estándar (ver recetas_componentes.csv).",
}
SLUG_RE = re.compile(r"^[a-z0-9]+(?:_[a-z0-9]+)*$")


def _num(valor: str, campo: str, fila_id: str, errores: list[str]) -> float | None:
    valor = (valor or "").strip()
    if valor == "":
        return None
    try:
        return float(valor)
    except ValueError:
        errores.append(f"[{fila_id}] '{campo}' no es numérico: {valor!r}")
        return None


def _fmt(x: float | None, decimales: int) -> str:
    if x is None:
        return ""
    texto = f"{round(x, decimales):.{decimales}f}"
    if "." in texto:
        texto = texto.rstrip("0").rstrip(".")
    return "0" if texto in ("-0", "") else texto


def _redondear(x: float, decimales: int) -> float | int:
    r = round(x, decimales)
    return int(r) if float(r).is_integer() else r


def kcal_atwater(f: dict) -> float:
    """Factores de Atwater; la fibra aporta 2 kcal/g y se resta de los carbohidratos totales."""
    carb_disponible = max(f["carbohidratos_g"] - f["fibra_g"], 0.0)
    return (
        4 * f["proteina_g"]
        + 4 * carb_disponible
        + 2 * f["fibra_g"]
        + 9 * f["grasa_g"]
        + 7 * f["alcohol_g"]
    )


def grupo_proteina(proteina_g: float, animal_pct: float) -> str:
    if proteina_g < 1.0:
        return ""
    if animal_pct >= 80:
        return "animal"
    if animal_pct <= 20:
        return "vegetal"
    return "mixta"


def alto_en_proteina(f: dict) -> bool:
    if f["kcal"] <= 0:
        return False
    pct_kcal = f["proteina_g"] * 4 / f["kcal"] * 100
    proteina_porcion = f["proteina_g"] * f["porcion_g"] / 100
    return pct_kcal > 20 and proteina_porcion >= 5


def leer_alimentos(errores: list[str]) -> list[dict]:
    with CSV_ALIMENTOS.open(encoding="utf-8-sig", newline="") as fh:
        lector = csv.DictReader(fh)
        faltantes = [c for c in COLUMNAS if c not in (lector.fieldnames or [])]
        if faltantes:
            errores.append(f"Faltan columnas en {CSV_ALIMENTOS.name}: {faltantes}")
            return []
        filas = []
        for crudo in lector:
            fid = (crudo["id"] or "").strip()
            f: dict = {
                "id": fid,
                "nombre": (crudo["nombre"] or "").strip(),
                "categoria": (crudo["categoria"] or "").strip(),
                "estado": (crudo["estado"] or "").strip(),
                "porcion_desc": (crudo["porcion_desc"] or "").strip(),
                "alias": [
                    a.strip() for a in (crudo["alias"] or "").split("|") if a.strip()
                ],
                "origen_dato": (crudo["origen_dato"] or "").strip(),
                "notas": (crudo["notas"] or "").strip(),
            }
            for campo in NUTRIENTES:
                f[campo] = _num(crudo[campo], campo, fid, errores)
            f["porcion_g"] = _num(crudo["porcion_g"], "porcion_g", fid, errores)
            f["proteina_animal_pct"] = _num(
                crudo["proteina_animal_pct"], "proteina_animal_pct", fid, errores
            )
            f["porcion_auto"] = f["origen_dato"] == "receta" and f["porcion_g"] is None
            filas.append(f)
    return filas


def leer_recetas(errores: list[str]) -> dict[str, list[tuple[str, float]]]:
    recetas: dict[str, list[tuple[str, float]]] = {}
    with CSV_RECETAS.open(encoding="utf-8-sig", newline="") as fh:
        for crudo in csv.DictReader(fh):
            rid = (crudo["receta_id"] or "").strip()
            cid = (crudo["componente_id"] or "").strip()
            gramos = _num(crudo["gramos"], "gramos", f"{rid}/{cid}", errores)
            if not rid or not cid or gramos is None:
                errores.append(f"Fila de receta incompleta: {dict(crudo)}")
                continue
            if gramos <= 0:
                errores.append(f"[{rid}] gramos <= 0 para el componente {cid}")
                continue
            recetas.setdefault(rid, []).append((cid, gramos))
    return recetas


def calcular_recetas(
    por_id: dict[str, dict],
    recetas: dict[str, list[tuple[str, float]]],
    errores: list[str],
) -> None:
    estado: dict[str, str] = {}

    def resolver(rid: str) -> None:
        if estado.get(rid) == "listo":
            return
        if estado.get(rid) == "visitando":
            errores.append(f"Ciclo detectado en la receta '{rid}'")
            return
        estado[rid] = "visitando"
        fila = por_id[rid]
        componentes = recetas.get(rid, [])
        if not componentes:
            errores.append(f"[{rid}] es receta pero no tiene componentes")
            estado[rid] = "listo"
            return
        total = {n: 0.0 for n in NUTRIENTES}
        proteina_animal = 0.0
        peso = 0.0
        for cid, gramos in componentes:
            comp = por_id.get(cid)
            if comp is None:
                errores.append(f"[{rid}] componente desconocido: {cid}")
                continue
            if comp["origen_dato"] == "receta":
                resolver(cid)
            factor = gramos / 100.0
            for n in NUTRIENTES:
                total[n] += (comp[n] or 0.0) * factor
            proteina_animal += (
                (comp["proteina_g"] or 0.0)
                * factor
                * ((comp["proteina_animal_pct"] or 0.0) / 100.0)
            )
            peso += gramos
        if peso <= 0:
            errores.append(f"[{rid}] peso total de la receta es 0")
            estado[rid] = "listo"
            return
        for n in NUTRIENTES:
            fila[n] = total[n] / peso * 100.0
        fila["proteina_animal_pct"] = (
            proteina_animal / total["proteina_g"] * 100.0
            if total["proteina_g"] > 0
            else 0.0
        )
        if fila["porcion_auto"]:
            fila["porcion_g"] = peso
        estado[rid] = "listo"

    for fila in por_id.values():
        if fila["origen_dato"] == "receta":
            resolver(fila["id"])


def _completar_vacios(f: dict) -> None:
    for n in NUTRIENTES:
        if f[n] is None:
            f[n] = 0.0
    if f["proteina_animal_pct"] is None:
        f["proteina_animal_pct"] = (
            100.0 if f["categoria"] in CATEGORIAS_ANIMALES else 0.0
        )
    if f["porcion_g"] is None:
        f["porcion_g"] = 100.0


def completar_base(filas: list[dict]) -> None:
    """Debe correr antes de calcular_recetas: las recetas usan el % animal de sus componentes."""
    for f in filas:
        if f["origen_dato"] != "receta":
            _completar_vacios(f)


def completar_derivados(filas: list[dict]) -> None:
    for f in filas:
        _completar_vacios(f)
        # Se clasifica con el % entero que se guarda, para que la fila no se contradiga.
        f["grupo_proteina"] = grupo_proteina(
            f["proteina_g"], round(f["proteina_animal_pct"])
        )
        f["alto_en_proteina"] = alto_en_proteina(f)


def validar(
    filas: list[dict], recetas: dict[str, list[tuple[str, float]]]
) -> tuple[list[str], list[str]]:
    errores: list[str] = []
    avisos: list[str] = []
    ids_categoria = {c for c, _ in CATEGORIAS}
    vistos: set[str] = set()
    ids_receta = {f["id"] for f in filas if f["origen_dato"] == "receta"}

    for f in filas:
        fid = f["id"]
        if not SLUG_RE.match(fid):
            errores.append(f"[{fid}] id inválido (usa snake_case sin tildes)")
        if fid in vistos:
            errores.append(f"[{fid}] id duplicado")
        vistos.add(fid)
        if not f["nombre"]:
            errores.append(f"[{fid}] nombre vacío")
        if f["categoria"] not in ids_categoria:
            errores.append(f"[{fid}] categoría desconocida: {f['categoria']}")
        if f["estado"] not in ESTADOS:
            errores.append(f"[{fid}] estado desconocido: {f['estado']}")
        if f["origen_dato"] not in ORIGENES:
            errores.append(f"[{fid}] origen_dato desconocido: {f['origen_dato']}")
        if any((f[n] or 0) < 0 for n in NUTRIENTES):
            errores.append(f"[{fid}] hay nutrientes negativos")
        if f["kcal"] > 900:
            errores.append(f"[{fid}] kcal por 100 g imposible: {f['kcal']}")
        masa = f["proteina_g"] + f["carbohidratos_g"] + f["grasa_g"] + f["alcohol_g"]
        if masa > 100.5:
            errores.append(
                f"[{fid}] proteína+carbos+grasa+alcohol supera 100 g ({masa:.1f})"
            )
        if f["fibra_g"] > f["carbohidratos_g"] + 0.01:
            errores.append(
                f"[{fid}] la fibra no puede superar a los carbohidratos totales"
            )
        if not 0 <= f["proteina_animal_pct"] <= 100:
            errores.append(f"[{fid}] proteina_animal_pct fuera de 0-100")
        if f["porcion_g"] <= 0:
            errores.append(f"[{fid}] porcion_g debe ser > 0")
        if not f["porcion_desc"]:
            errores.append(f"[{fid}] falta porcion_desc")

        esperado = kcal_atwater(f)
        if abs(esperado - f["kcal"]) > max(0.15 * f["kcal"], 12):
            avisos.append(
                f"[{fid}] kcal={f['kcal']:.0f} pero los macros suman ~{esperado:.0f} kcal (revisar)"
            )

    for rid in recetas:
        if rid not in ids_receta:
            errores.append(
                f"recetas_componentes.csv usa '{rid}', que no es una fila con origen 'receta'"
            )
    return errores, avisos


def escribir_csv(filas: list[dict]) -> None:
    with CSV_ALIMENTOS.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(COLUMNAS)
        for f in filas:
            w.writerow(
                [
                    f["id"],
                    f["nombre"],
                    f["categoria"],
                    f["estado"],
                    _fmt(f["kcal"], 1),
                    _fmt(f["proteina_g"], 2),
                    _fmt(f["carbohidratos_g"], 2),
                    _fmt(f["grasa_g"], 2),
                    _fmt(f["fibra_g"], 2),
                    _fmt(f["alcohol_g"], 2),
                    f["porcion_desc"],
                    "" if f["porcion_auto"] else _fmt(f["porcion_g"], 1),
                    _fmt(f["proteina_animal_pct"], 0),
                    f["grupo_proteina"],
                    "true" if f["alto_en_proteina"] else "false",
                    "|".join(f["alias"]),
                    f["origen_dato"],
                    f["notas"],
                ]
            )


def escribir_json(
    filas: list[dict], recetas: dict[str, list[tuple[str, float]]]
) -> None:
    alimentos = []
    for f in filas:
        alimentos.append(
            {
                "id": f["id"],
                "nombre": f["nombre"],
                "categoria": f["categoria"],
                "estado": f["estado"],
                "kcal": _redondear(f["kcal"], 1),
                "proteina_g": _redondear(f["proteina_g"], 2),
                "carbohidratos_g": _redondear(f["carbohidratos_g"], 2),
                "grasa_g": _redondear(f["grasa_g"], 2),
                "fibra_g": _redondear(f["fibra_g"], 2),
                "alcohol_g": _redondear(f["alcohol_g"], 2),
                "porcion_desc": f["porcion_desc"],
                "porcion_g": _redondear(f["porcion_g"], 1),
                "proteina_animal_pct": round(f["proteina_animal_pct"]),
                "grupo_proteina": f["grupo_proteina"] or None,
                "alto_en_proteina": f["alto_en_proteina"],
                "alias": f["alias"],
                "origen_dato": f["origen_dato"],
                "notas": f["notas"] or None,
            }
        )
    recetas_json = [
        {
            "id": rid,
            "componentes": [
                {"alimento_id": cid, "gramos": _redondear(g, 1)} for cid, g in comps
            ],
        }
        for rid, comps in recetas.items()
    ]
    huella = hashlib.sha256(
        json.dumps(
            {"a": alimentos, "r": recetas_json}, ensure_ascii=False, sort_keys=True
        ).encode("utf-8")
    ).hexdigest()[:12]
    salida = {
        "meta": {
            "nombre": "Base de alimentos peruanos de ArkaFood",
            "version": f"sha256-{huella}",
            "unidad_base": "Valores por 100 g de porción comestible; en bebidas 100 ml ≈ 100 g.",
            "carbohidratos": "Totales (incluyen fibra).",
            "origen_dato": ORIGENES,
            "advertencia": (
                "Valores aproximados para uso personal y educativo. Verifica los alimentos clave "
                "contra las Tablas Peruanas de Composición de Alimentos (INS/CENAN) antes de un uso "
                "profesional o clínico."
            ),
            "total_alimentos": len(alimentos),
        },
        "categorias": [
            {"id": cid, "nombre": nombre, "orden": i}
            for i, (cid, nombre) in enumerate(CATEGORIAS)
        ],
        "alimentos": alimentos,
        "recetas": recetas_json,
    }
    with JSON_SALIDA.open("w", encoding="utf-8") as fh:
        json.dump(salida, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawTextHelpFormatter
    )
    parser.add_argument(
        "--check", action="store_true", help="solo valida, no escribe archivos"
    )
    args = parser.parse_args()

    errores: list[str] = []
    filas = leer_alimentos(errores)
    recetas = leer_recetas(errores)
    completar_base(filas)
    por_id = {f["id"]: f for f in filas}
    calcular_recetas(por_id, recetas, errores)
    completar_derivados(filas)
    errores_val, avisos = validar(filas, recetas)
    errores.extend(errores_val)

    base = sum(1 for f in filas if f["origen_dato"] != "receta")
    print(f"Alimentos: {len(filas)} ({base} base + {len(filas) - base} recetas)")
    for aviso in avisos:
        print(f"  aviso: {aviso}")
    for error in errores:
        print(f"  ERROR: {error}")

    if errores:
        print(f"{len(errores)} error(es). No se escribieron archivos.")
        return 1
    if args.check:
        print("Validación OK (modo --check, sin cambios).")
        return 0
    escribir_csv(filas)
    escribir_json(filas, recetas)
    print(f"Escritos: {CSV_ALIMENTOS.name}, {JSON_SALIDA.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
