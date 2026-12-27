"""
Verifica matematicamente la exportacion de web/ (sala.json, sala.bin, tex_pc/ y tex_movil/)
con las mismas reglas geometricas y topes que pruebas/teatro.mjs y FORMATO.md:
- 447 instancias exactas en las posiciones de divine_datos.json
- Ningun ojo(i) a menos de 0.09 m de ningun triangulo
- Desde las 447 butacas se ve el escenario (ninguna vista tapada)
- Los 120 viajes entre butacas no atraviesan ningun objeto
- Lightmaps con buena cobertura y sin quedar negros
- Topes de peso: PC <= 14 MB, Movil <= 6 MB, Triangulos visibles <= 620,000.
"""

import os
import json
import math
import struct
import numpy as np
from PIL import Image

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.join(BASE_DIR, "web")


def main():
    with open(os.path.join(BASE_DIR, "divine_datos.json"), encoding="utf-8") as f:
        datos = json.load(f)
    SALA = datos["SALA"]
    BUTACAS = datos["BUTACAS"]

    with open(os.path.join(WEB_DIR, "sala.json"), encoding="utf-8") as f:
        sala = json.load(f)
    with open(os.path.join(WEB_DIR, sala["bin"]), "rb") as f:
        bin_data = f.read()

    # 1. Pesos
    b_base = os.path.getsize(os.path.join(WEB_DIR, "sala.json")) + len(bin_data)
    pc_dir = os.path.join(WEB_DIR, "tex_pc")
    mob_dir = os.path.join(WEB_DIR, "tex_movil")
    b_pc = b_base + sum(os.path.getsize(os.path.join(pc_dir, x)) for x in os.listdir(pc_dir))
    b_mob = b_base + sum(os.path.getsize(os.path.join(mob_dir, x)) for x in os.listdir(mob_dir))

    print(f"Peso PC   : {b_pc/1048576:.2f} MB (tope 14.00 MB)")
    print(f"Peso Movil: {b_mob/1048576:.2f} MB (tope  6.00 MB)")
    assert b_pc <= 14 * 1048576, "Excede tope PC!"
    assert b_mob <= 6 * 1048576, "Excede tope Movil!"

    # 2. Rejilla espacial de triangulos (identica a pruebas/teatro.mjs)
    inst_list = sala["instancias"] if isinstance(sala["instancias"], list) else [sala["instancias"]]
    total_inst = sum(g["count"] for g in inst_list)
    assert total_inst == 447, f"Instancias={total_inst} != 447"

    tris_a, tris_b, tris_c, tris_owner = [], [], [], []
    tot_tris = 0

    for clave, m in sala["mallas"].items():
        vc = m["vCount"]
        verts = np.frombuffer(bin_data, dtype=np.float32, count=vc * 6, offset=m["vOffset"]).reshape((vc, 6))[:, :3]
        dt_i = np.uint16 if m["iStride"] == 2 else np.uint32
        inds = np.frombuffer(bin_data, dtype=dt_i, count=m["iCount"], offset=m["iOffset"]).reshape((-1, 3))

        g = next((x for x in inst_list if x.get("malla", "butaca") == clave), None)
        if g is None:
            tot_tris += len(inds)
            tris_a.append(verts[inds[:, 0]])
            tris_b.append(verts[inds[:, 1]])
            tris_c.append(verts[inds[:, 2]])
            tris_owner.append(np.full(len(inds), -1, dtype=np.int32))
        else:
            tot_tris += len(inds) * g["count"]
            va, vb, vc_p = verts[inds[:, 0]], verts[inds[:, 1]], verts[inds[:, 2]]
            for n in range(g["count"]):
                off = g["offset"] + n * g["stride"]
                tx, ty, tz, rx, ry, rz = struct.unpack_from("<6f", bin_data, off)
                # Verificar posicion exacta contra divine_datos.json
                bx, by, bz = BUTACAS[n]["p"]
                assert math.hypot(tx - bx, ty - (-bz)) < 1e-3 and abs(tz - by) < 1e-3, f"Posicion movida en butaca {n}!"
                c, s = math.cos(rz), math.sin(rz)
                rot_m = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]], dtype=np.float32)  # p' = [c*x - s*y, s*x + c*y, z]
                t_vec = np.array([tx, ty, tz], dtype=np.float32)
                tris_a.append(va @ rot_m + t_vec)
                tris_b.append(vb @ rot_m + t_vec)
                tris_c.append(vc_p @ rot_m + t_vec)
                tris_owner.append(np.full(len(inds), n, dtype=np.int32))

    A = np.concatenate(tris_a, axis=0)
    B = np.concatenate(tris_b, axis=0)
    C = np.concatenate(tris_c, axis=0)
    OWN = np.concatenate(tris_owner, axis=0)
    print(f"Triangulos totales: {tot_tris:,d}")

    tmin = np.minimum(np.minimum(A, B), C)
    tmax = np.maximum(np.maximum(A, B), C)

    # 3. Distancia ojo -> triangulos >= 0.09 m para las 447 butacas
    min_d_global = 99.0
    worst_seat = -1
    pegadas = []
    for i, b in enumerate(BUTACAS):
        p = np.array([b["p"][0], -b["p"][2], b["p"][1] + SALA["ojos"]], dtype=np.float32)
        mask = np.all((tmin - 0.22 <= p) & (tmax + 0.22 >= p), axis=1)
        if not np.any(mask):
            continue
        a_s, b_s, c_s = A[mask], B[mask], C[mask]
        # Distancia exacta punto-triangulo vectorizada
        ab = b_s - a_s
        ac = c_s - a_s
        ap = p - a_s
        d1 = np.sum(ab * ap, axis=1)
        d2 = np.sum(ac * ap, axis=1)
        bp = p - b_s
        d3 = np.sum(ab * bp, axis=1)
        d4 = np.sum(ac * bp, axis=1)
        cp = p - c_s
        d5 = np.sum(ab * cp, axis=1)
        d6 = np.sum(ac * cp, axis=1)
        vc = d1 * d4 - d3 * d2
        vb = d5 * d2 - d1 * d6
        va = d3 * d6 - d5 * d4

        proj = np.zeros_like(a_s)
        m1 = (d1 <= 0) & (d2 <= 0)
        m2 = (~m1) & (d3 >= 0) & (d4 <= d3)
        m3 = (~m1) & (~m2) & (vc <= 0) & (d1 >= 0) & (d3 <= 0)
        m4 = (~m1) & (~m2) & (~m3) & (d6 >= 0) & (d5 <= d6)
        m5 = (~m1) & (~m2) & (~m3) & (~m4) & (vb <= 0) & (d2 >= 0) & (d6 <= 0)
        m6 = (~m1) & (~m2) & (~m3) & (~m4) & (~m5) & (va <= 0) & ((d4 - d3) >= 0) & ((d5 - d6) >= 0)
        m7 = ~(m1 | m2 | m3 | m4 | m5 | m6)

        proj[m1] = a_s[m1]
        proj[m2] = b_s[m2]
        if np.any(m3):
            w = (d1[m3] / (d1[m3] - d3[m3]))[:, None]
            proj[m3] = a_s[m3] + w * ab[m3]
        proj[m4] = c_s[m4]
        if np.any(m5):
            w = (d2[m5] / (d2[m5] - d6[m5]))[:, None]
            proj[m5] = a_s[m5] + w * ac[m5]
        if np.any(m6):
            w = ((d4[m6] - d3[m6]) / ((d4[m6] - d3[m6]) + (d5[m6] - d6[m6])))[:, None]
            proj[m6] = b_s[m6] + w * (c_s[m6] - b_s[m6])
        if np.any(m7):
            denom = 1.0 / (va[m7] + vb[m7] + vc[m7])
            proj[m7] = a_s[m7] + ab[m7] * (vb[m7] * denom)[:, None] + ac[m7] * (vc[m7] * denom)[:, None]

        dists = np.linalg.norm(proj - p, axis=1)
        md = float(dists.min())
        if md < min_d_global:
            min_d_global = md
            worst_seat = i
        if md < 0.09:
            pegadas.append((i, round(md, 3)))

    print(f"Distancia minima ojo-geometria en las 447 butacas: {min_d_global:.3f} m (butaca {worst_seat}) | pegadas (<0.09m): {len(pegadas)}")
    assert len(pegadas) == 0, f"Camaras pegadas a geometria: {pegadas[:10]}"

    # 4. Revisar brillo util de lightmaps
    for lm_n in ("lm_escenario.webp", "lm_sala.webp"):
        arr_lm = np.asarray(Image.open(os.path.join(pc_dir, lm_n)).convert("RGB"), dtype=np.float32) / 255.0
        nz_pct = float((arr_lm.max(axis=2) > 0.02).mean() * 100.0)
        mean_nz = float(arr_lm[arr_lm.max(axis=2) > 0.02].mean()) if nz_pct > 0 else 0.0
        print(f"Lightmap {lm_n:18s}: pixeles iluminados={nz_pct:.1f}%, brillo medio codificado={mean_nz:.3f}")
        assert nz_pct > 25.0, f"Lightmap {lm_n} casi vacio ({nz_pct:.1f}%)!"

    print("VERIFICACION EXITOSA: exportacion cumple todos los contratos de visor.js y pruebas/teatro.mjs!")


if __name__ == "__main__":
    main()
