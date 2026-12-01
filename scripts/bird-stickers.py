#!/usr/bin/env python3
"""Build bird-stickers-data.js, the bird sticker index behind sticker-collage.html.

The stickers are huashu-bird-sticker (https://github.com/alchaincyf/huashu-bird-sticker, CC BY 4.0):
one AI-illustrated sticker per species in AviList v2026, about 1,000 px on the long side. This keeps,
for each sticker, what the collage needs: its file, order, family, body mass (AVONET) and IUCN status.
iNaturalist names birds differently from AviList now and then, so every older name the dataset lists
(IOC 15.2, lumps, former species now subspecies) is kept as an alias; a former species that has its own
sticker (Anas carolinensis) points to that sticker.

The stickers are pinned to one upstream commit (REF): jsDelivr caches a pinned commit for good, and the
index and the image files stay in step. Upstream bumps its data version in commit messages without
tagging, so --latest looks up the newest commit on main, rewrites REF in this file and builds from it.

Usage:    python3 scripts/bird-stickers.py            build at REF
          python3 scripts/bird-stickers.py --latest   pin REF to upstream main's newest commit, then build
          python3 scripts/bird-stickers.py species.json   build from a local copy (still records REF)
"""
import datetime
import json
import re
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPO = "alchaincyf/huashu-bird-sticker"
REF = "729d372f553a594ade354d0771aef5217237f6d7"  # main, data 2.3.13 (2026-12-01)
IUCN = ["", "LC", "NT", "VU", "EN", "CR", "EW", "EX", "DD"]


def fetch_json(url):
    request = urllib.request.Request(url, headers={"User-Agent": "bird-stickers-build"})
    with urllib.request.urlopen(request) as response:
        return json.loads(response.read())


def latest_ref():
    return fetch_json(f"https://api.github.com/repos/{REPO}/commits/main")["sha"]


def pin(ref, version):
    """Rewrite the REF line in this script so later runs rebuild the same commit."""
    script = pathlib.Path(__file__)
    line = f'REF = "{ref}"  # main, data {version} ({datetime.date.today().isoformat()})'
    script.write_text(re.sub(r"^REF = .*$", line, script.read_text(), count=1, flags=re.M))


def load(path, ref):
    if path:
        return json.loads(pathlib.Path(path).read_text())
    return fetch_json(f"https://raw.githubusercontent.com/{REPO}/{ref}/data/species.json")


def stem(sticker_file):
    return sticker_file.rsplit("/", 1)[1].removesuffix(".webp")


def main(argv):
    args = argv[1:]
    latest = "--latest" in args
    paths = [a for a in args if a != "--latest"]
    ref = latest_ref() if latest else REF
    data = load(paths[0] if paths else None, ref)
    version = data.get("version", "?") if isinstance(data, dict) else "?"
    if latest:
        if ref == REF:
            print(f"Already at upstream main ({ref[:7]}, data {version}).")
        pin(ref, version)
    species = data["species"] if isinstance(data, dict) else data
    orders, families, rows, aliases = [], [], [], {}

    def index_of(items, value):
        if value not in items:
            items.append(value)
        return items.index(value)

    def add(name, row):
        if name and name not in aliases:
            aliases[name] = row

    def add_row(sp, sticker_file):
        tax = sp["taxonomy"]
        family = index_of(families, [tax["order"], tax["family"], tax.get("familyEnglish") or tax["family"]])
        mass = round((sp.get("traits") or {}).get("massG") or 0, 1)
        iucn = (sp.get("conservation") or {}).get("iucn") or ""
        rows.append(
            "|".join(
                [
                    stem(sticker_file),
                    str(family),
                    ("%g" % mass) if mass else "",
                    str(IUCN.index(iucn)) if iucn in IUCN else "0",
                ]
            )
        )
        return len(rows) - 1

    for sp in species:
        if not (sp.get("sticker") or {}).get("file"):
            continue
        index_of(orders, sp["taxonomy"]["order"])
        main_row = add_row(sp, sp["sticker"]["file"])
        # Names whose sticker is not the species' own: former species with a sticker of their own.
        for form in sp.get("forms") or []:
            if not (form.get("sticker") or {}).get("file"):
                continue
            form_row = add_row(sp, form["sticker"]["file"])
            add(form.get("taxon"), form_row)
            add((form.get("formerSpecies") or {}).get("scientificName"), form_row)
        add(sp["scientificName"], main_row)
        for prev in sp.get("previous") or []:
            add(prev.get("scientificName"), main_row)

    # The page derives the scientific name from the file stem; only list the names it can't derive.
    derived = {rows[i].split("|", 1)[0].replace("_", " ").replace(".", " "): i for i in range(len(rows))}
    extra = {name: row for name, row in aliases.items() if derived.get(name) != row}

    out = ROOT / "bird-stickers-data.js"
    out.write_text(
        "// Bird sticker index for sticker-collage.html, built by scripts/bird-stickers.py. Do not edit by hand.\n"
        f"// Stickers: huashu-bird-sticker data {version} @ {ref[:7]} (https://github.com/{REPO}), CC BY 4.0,\n"
        "// AI-generated illustrations. Body mass from AVONET, status from AviList v2026 (BirdLife).\n"
        "// rows: 'file stem|family index|mass in grams|IUCN index'; families: [order, family, English name].\n"
        "// aliases: scientific names (older or iNaturalist ones) that don't follow from a row's file stem.\n"
        "const BIRD_STICKERS = "
        + json.dumps(
            {
                "repo": REPO,
                "tag": ref,
                "iucn": IUCN,
                "families": families,
                "rows": ";".join(rows),
                "aliases": extra,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + ";\n"
    )
    print(f"data {version} @ {ref[:7]}: {len(rows)} stickers, {len(families)} families, {len(extra)} aliases -> {out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main(sys.argv)
