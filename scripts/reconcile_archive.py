#!/usr/bin/env python3
"""Per-record reconciliation: master workbook (FILM_MASTER_DB) vs the website catalogue.

Read-only for both sources. D1 is not read, so every row has d1_status=not_checked.
Needs openpyxl. Writes data/archive-reconciliation-records.csv.
"""
import csv, difflib, json, re, unicodedata
from collections import Counter
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parents[1]
EMPTY = {"", "-", "—"}

def text(value):
    value = " ".join(unicodedata.normalize("NFKC", str(value if value is not None else "")).split())
    return "" if value in EMPTY else value

def key(value):
    return text(value).casefold()

def loose(value):
    return re.sub(r"\W+", "", re.sub(r"\(.*?\)", "", key(value)))

def sheet(book, name):
    rows = book[name].iter_rows(values_only=True)
    header = next(rows)
    return [dict(zip(header, row)) for row in rows if any(cell is not None for cell in row)]

book = openpyxl.load_workbook(ROOT / "data/source/AnimaSipar_Master_Data_Workbook_v3.xlsx", read_only=True, data_only=True)
films = sheet(book, "FILM_MASTER_DB")
html = (ROOT / "website/index.html").read_text(encoding="utf-8")
start = html.index("window.ANIMASIPAR_DATA=") + len("window.ANIMASIPAR_DATA=")
site = json.JSONDecoder().raw_decode(html, start)[0]["films"]

book_titles = Counter(key(f["title"]) for f in films)
site_titles = Counter(key(f["title"]) for f in site)
by_title = {}
for film in site:
    by_title.setdefault(key(film["title"]), film)

records, used = [], set()
for film in films:
    title, other, notes = key(film["title"]), by_title.get(key(film["title"])), []
    if other:
        used.add(title)
    if book_titles[title] > 1 or site_titles[title] > 1:
        disposition = "Duplicate"
        notes.append("same title appears more than once in one source")
    elif other:
        for label, a, b in (("year", film["release_year"], other.get("year")),
                            ("creator", film["creator_names_raw"], other.get("creator")),
                            ("studio", film["organization_names_raw"], other.get("studio"))):
            if key(a) != key(b):
                notes.append(f"{label}: workbook '{text(a)}' / website '{text(b)}'")
        disposition = "Conflicting" if notes else "Matched"
    else:
        near = [s["title"] for s in site if key(s["title"]) not in book_titles and (
            loose(s["title"]) == loose(film["title"]) or
            difflib.SequenceMatcher(None, key(s["title"]), title).ratio() >= 0.9)]
        disposition = "Needs review" if near else "Missing"
        if near:
            notes.append("similar website title: " + ", ".join(near))
    records.append([film["source_record_key"], film["source_no"], text(film["title"]), disposition,
                    "workbook+website" if other else "workbook", "not_checked", "; ".join(notes)])
for film in site:
    if key(film["title"]) not in used:
        records.append(["", film.get("id", ""), text(film["title"]), "Needs review", "website", "not_checked", "not in workbook"])

with open(ROOT / "data/archive-reconciliation-records.csv", "w", newline="", encoding="utf-8") as handle:
    writer = csv.writer(handle, lineterminator="\n")
    writer.writerow(["source_record_key", "source_no", "title", "disposition", "found_in", "d1_status", "notes"])
    writer.writerows(records)

print("workbook", len(films), "website", len(site))
print(dict(Counter(r[3] for r in records)))
for name, column in (("FILM_CONTRIBUTORS", "person_id"), ("FILM_ORG_LINKS", "organization_id")):
    rows = sheet(book, name)
    print(name, len(rows), "without", column, sum(1 for r in rows if not r.get(column)))
