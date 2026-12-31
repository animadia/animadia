#!/usr/bin/env python3
"""Registri aset logo dari website/assets/Logo + CSV B8/B9.

Menulis website/logo-registry.js (di luar folder logo, agar website tetap utuh
bila folder itu dikosongkan). Status:
  approved    - CSV berstatus OK tanpa "PERLU CEK"; dipasang di website
  needs_check - ada catatan yang harus diverifikasi; tidak dipasang
  unlisted    - file ada tetapi tidak tercatat di CSV; tidak dipasang
  alternate   - varian yang tidak dipakai
  missing     - gagal/ditolak, atau CSV menyebut file yang tidak ada
Kolom organization_id dan tanggal dipertahankan dari registri sebelumnya.
Pakai --check untuk memastikan file terdaftar tidak ditimpa atau hilang diam-diam.
File baru yang belum terdaftar hanya diberi peringatan: tidak akan tampil di website.
"""
import csv, hashlib, json, re, struct, sys
from datetime import date
from pathlib import Path

LOGO = Path(__file__).resolve().parents[1] / "website/assets/Logo"
OUT = LOGO.parents[1] / "logo-registry.js"
PREFIX = "window.ANIMASIPAR_LOGOS="

# Nama lain untuk entitas yang sama (dipakai bila organization_id belum diisi).
ALIASES = {
    "ainaki": ["AINAKI — Asosiasi Industri Animasi Indonesia"],
    "hellomotion": ["HelloMotion"],
    "smk-rus": ["SMK Raden Umar Said Kudus (SMK RUS)"],
}

def previous():
    if not OUT.exists():
        return {}
    text = OUT.read_text(encoding="utf-8")
    return {item["file"] or item["slug"]: item for item in json.loads(text[text.index(PREFIX) + len(PREFIX):].rstrip().rstrip(";"))}

def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

def listed():
    rows = {}
    for path in sorted(LOGO.glob("*.csv")):
        for row in csv.DictReader(path.open(encoding="utf-8-sig")):
            name = (row.get("Entitas") or row.get("nama") or "").strip()
            file = (row.get("File logogram B8") or "").strip()
            slug = (row.get("slug") or "").strip() or slugify(name)
            status = (row.get("Status") or row.get("status") or "").strip()
            note = (row.get("Catatan") or row.get("catatan") or "").strip()
            if not file and (LOGO / f"{slug}_logogram.png").exists():
                file = f"{slug}_logogram.png"
            rows[slug] = {"name": name, "file": file, "source_status": status, "note": note,
                          "source": (row.get("Sumber gambar") or row.get("sumber") or "").strip()}
    return rows

def build():
    old, rows, items = previous(), listed(), []
    by_file = {r["file"]: (slug, r) for slug, r in rows.items() if r["file"]}
    files = sorted(p.name for p in LOGO.glob("*.png"))
    for file in files:
        data = (LOGO / file).read_bytes()
        slug, row = by_file.get(file, (file.rsplit("_logogram", 1)[0], None))
        if row is None:
            name = slug.replace("-", " ").title()
            status = "alternate" if file.endswith("_hitam.png") else "unlisted"
            row = {"name": name, "note": "", "source": "", "source_status": ""}
        else:
            name = row["name"]
            flagged = "perlu cek" in row["note"].lower()
            flagged = flagged or "cek versi" in row["note"].lower()
            status = "approved" if row["source_status"].lower().startswith(("ok", "crop", "wordmark")) and not flagged else "needs_check"
        width, height = struct.unpack(">II", data[16:24])
        prior = old.get(file, {})
        digest = hashlib.sha256(data).hexdigest()
        items.append({"slug": slug, "name": name, "file": file, "status": status,
                      "organization_id": prior.get("organization_id", ""), "aliases": ALIASES.get(slug, []),
                      "sha256": digest, "bytes": len(data), "mime": "image/png", "width": width, "height": height,
                      "recorded": prior["recorded"] if prior.get("sha256") == digest else date.today().isoformat(),
                      "source": row["source"], "note": row["note"]})
    for slug, row in sorted(rows.items()):
        if not row["file"] or row["file"] not in files:
            items.append({"slug": slug, "name": row["name"], "file": "", "status": "missing", "organization_id": "",
                          "source": row["source"], "note": row["note"] or row["source_status"]})
    return items

def check():
    problems = []
    registered = previous()
    for item in registered.values():
        if item["file"]:
            path = LOGO / item["file"]
            if not path.exists():
                problems.append("hilang: " + item["file"])
            elif hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]:
                problems.append("isi berubah, simpan sebagai file baru: " + item["file"])
    for p in sorted(LOGO.glob("*.png")):
        if p.name not in registered:
            print("WARN belum terdaftar, tidak ditampilkan:", p.name)
    if problems:
        raise SystemExit("FAIL logo registry\n" + "\n".join(problems))
    print("logo registry: passed", len(registered), "entries")

if "--check" in sys.argv:
    check()
else:
    items = build()
    OUT.write_text("/* Dibuat oleh scripts/build_logo_manifest.py */\n" + PREFIX + json.dumps(items, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    from collections import Counter
    print(dict(Counter(i["status"] for i in items)))
