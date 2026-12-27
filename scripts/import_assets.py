#!/usr/bin/env python3
"""Import and optimize real Zee, equipment, and official item artwork into assets/media/.

Sources:
1. Local scraped official asset cache (E:\\zeeverse-assets\\zee & items)
2. Official Zeeverse GitBook Zeedex images (for Curve Llama, Funky Curve Llama, Inaji, Sacred Inaji)
3. Existing report art (mulcher-evo-line.webp -> Moku / Molko / Mulcher crops)
4. Official metadata CDN (https://metadata.zee-verse.com/items/images/<id>.png) for items not yet in local cache

Outputs lightweight WebP icons under assets/media/{zees,items}/ and writes data/media_manifest.json.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import io
import json
from pathlib import Path
import re
import urllib.error
import urllib.request
from PIL import Image, ImageOps

PROJECT = Path(__file__).resolve().parents[1]
DEFAULT_ASSETS = Path(r"E:\zeeverse-assets")
MEDIA_DIR = PROJECT / "assets" / "media"
ZEE_OUT = MEDIA_DIR / "zees"
ITEM_OUT = MEDIA_DIR / "items"
DATA_DIR = PROJECT / "data"

GAMEDOCS_ZEE_URLS = {
    "curve-llama": "https://3863610859-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F7w97Je8drRGZeE4PXUBl%2Fuploads%2F8Qt1cR2GAOfWVduG5UXT%2Fliama%20common.png?alt=media&token=d2bfa924-87d3-4e6a-989c-a881e4bdd36f",
    "funky-curve-llama": "https://3863610859-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F7w97Je8drRGZeE4PXUBl%2Fuploads%2F4mejZteMNuHsMYGbM55i%2Fliama%20legendary.png?alt=media&token=d71e6874-2f9c-42e2-a911-34c273c756eb",
    "inaji": "https://3863610859-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F7w97Je8drRGZeE4PXUBl%2Fuploads%2FXtrZVhkXAhjpe6pUTY9r%2FInaji%201%20(1).png?alt=media&token=e062dad6-093a-49b5-adfd-ff0463857e0e",
    "sacred-inaji": "https://3863610859-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F7w97Je8drRGZeE4PXUBl%2Fuploads%2Fd2yAoxp1qvDFNIKPZm0H%2FInaji%203%20(1).png?alt=media&token=c8f7a9c3-695b-4b5c-98d8-5a26027a5ee6",
}


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def save_webp(img: Image.Image, dest: Path, max_size: int, quality: int = 82) -> None:
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA")
    img = ImageOps.contain(img, (max_size, max_size), Image.Resampling.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.save(dest, format="WEBP", quality=quality, method=4)


def fetch_image(url: str, timeout: int = 12) -> Image.Image | None:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
        if len(raw) < 200:
            return None
        return Image.open(io.BytesIO(raw))
    except Exception:
        return None


def crop_square_region(src: Image.Image, box_frac: tuple[float, float, float, float]) -> Image.Image:
    w, h = src.size
    x0, y0, x1, y1 = (
        int(w * box_frac[0]),
        int(h * box_frac[1]),
        int(w * box_frac[2]),
        int(h * box_frac[3]),
    )
    crop = src.crop((x0, y0, x1, y1)).convert("RGBA")
    cw, ch = crop.size
    side = max(cw, ch)
    bg = crop.getpixel((2, 2))
    canvas = Image.new("RGBA", (side, side), bg)
    canvas.paste(crop, ((side - cw) // 2, (side - ch) // 2))
    return canvas


def import_zees(assets_dir: Path, zees_data: dict) -> dict[str, dict[str, str]]:
    ZEE_OUT.mkdir(parents=True, exist_ok=True)
    local_map: dict[str, Path] = {}
    zee_src = assets_dir / "zee"
    if zee_src.is_dir():
        for p in sorted(zee_src.glob("*.png")):
            prefix = p.stem.rsplit("_", 1)[0]
            local_map[slugify(prefix)] = p

    # Convert all local Zee PNGs (both EVO1 and EVO2 + Lapsa)
    converted: dict[str, str] = {}
    for slug, src_path in local_map.items():
        dest = ZEE_OUT / f"{slug}.webp"
        with Image.open(src_path) as im:
            save_webp(im, dest, max_size=240, quality=84)
        converted[slug] = f"media/zees/{slug}.webp"

    # Fetch missing official GitBook portraits (Curve Llama, Funky Curve Llama, Inaji, Sacred Inaji)
    for slug, url in GAMEDOCS_ZEE_URLS.items():
        if slug in converted:
            continue
        im = fetch_image(url)
        if im is not None:
            dest = ZEE_OUT / f"{slug}.webp"
            save_webp(im, dest, max_size=240, quality=84)
            converted[slug] = f"media/zees/{slug}.webp"
            print(f"FETCHED ZEE {slug} from gamedocs")

    # Crop Moku, Molko, and Mulcher from existing official AMA preview art
    mulcher_art = PROJECT / "reports" / "images" / "2026-12-03" / "mulcher-evo-line.webp"
    if mulcher_art.is_file():
        with Image.open(mulcher_art) as sheet:
            crops = {
                "moku": (0.05, 0.44, 0.28, 0.94),
                "molko": (0.28, 0.26, 0.54, 0.94),
                "mulcher": (0.53, 0.04, 0.96, 0.95),
            }
            for slug, box in crops.items():
                dest = ZEE_OUT / f"{slug}.webp"
                save_webp(crop_square_region(sheet, box), dest, max_size=240, quality=84)
                converted[slug] = f"media/zees/{slug}.webp"

    manifest: dict[str, dict[str, str]] = {}
    for z in zees_data["species"]:
        s1 = z["id"]
        s2 = slugify(z.get("evo2") or z["name"])
        entry: dict[str, str] = {}
        if s1 in converted:
            entry["evo1"] = converted[s1]
        if s2 in converted and s2 != s1:
            entry["evo2"] = converted[s2]
        elif s1 in converted:
            entry["evo2"] = converted[s1]
        if entry:
            manifest[s1] = entry
    if "mulcher" in converted:
        manifest["mulcher"] = {"evo1": converted["mulcher"]}
    if "lapsa" in converted:
        manifest["lapsa"] = {"evo1": converted["lapsa"]}
    return manifest


def import_items(assets_dir: Path, items_data: dict, fetch_missing: bool = True) -> dict[str, str]:
    ITEM_OUT.mkdir(parents=True, exist_ok=True)
    local_pngs: dict[str, Path] = {}
    item_src = assets_dir / "items"
    if item_src.is_dir():
        for p in sorted(item_src.glob("*.png")):
            item_id = p.name.split("_", 1)[0]
            local_pngs[item_id] = p

    # Also build fallback lookup from existing heist/art/*.webp by slugified name
    heist_art: dict[str, Path] = {}
    heist_dir = PROJECT / "heist" / "art"
    if heist_dir.is_dir():
        for p in heist_dir.glob("*.webp"):
            heist_art[slugify(p.stem)] = p

    manifest: dict[str, str] = {}
    missing_items: list[dict] = []

    for it in items_data["items"]:
        iid = it["id"]
        dest = ITEM_OUT / f"{iid}.webp"
        if iid in local_pngs:
            with Image.open(local_pngs[iid]) as im:
                save_webp(im, dest, max_size=128, quality=82)
            manifest[iid] = f"media/items/{iid}.webp"
        else:
            missing_items.append(it)

    fetched_ok = 0
    if fetch_missing and missing_items:
        def _download_one(it: dict) -> tuple[str, bool]:
            iid = it["id"]
            url = f"https://metadata.zee-verse.com/items/images/{iid}.png"
            im = fetch_image(url, timeout=8)
            if im is not None:
                dest = ITEM_OUT / f"{iid}.webp"
                save_webp(im, dest, max_size=128, quality=82)
                return iid, True
            # Fallback to heist/art by name slug if present
            alt = heist_art.get(slugify(it["name"]))
            if alt is not None:
                with Image.open(alt) as im2:
                    save_webp(im2, ITEM_OUT / f"{iid}.webp", max_size=128, quality=82)
                return iid, True
            return iid, False

        with ThreadPoolExecutor(max_workers=12) as pool:
            futs = [pool.submit(_download_one, it) for it in missing_items]
            for fut in as_completed(futs):
                iid, ok = fut.result()
                if ok:
                    manifest[iid] = f"media/items/{iid}.webp"
                    fetched_ok += 1

    print(f"ITEMS ART: {len(manifest)} / {len(items_data['items'])} covered ({fetched_ok} fetched/fallback)")
    return dict(sorted(manifest.items()))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=DEFAULT_ASSETS)
    parser.add_argument("--no-fetch", action="store_true")
    args = parser.parse_args()

    zees_data = json.loads((DATA_DIR / "zees.json").read_text(encoding="utf-8"))
    items_data = json.loads((DATA_DIR / "items.json").read_text(encoding="utf-8"))

    zee_manifest = import_zees(args.assets, zees_data)
    item_manifest = import_items(args.assets, items_data, fetch_missing=not args.no_fetch)

    out = {
        "zees": zee_manifest,
        "items": item_manifest,
    }
    (DATA_DIR / "media_manifest.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    total_kb = sum(p.stat().st_size for p in MEDIA_DIR.rglob("*.webp")) / 1024
    print(f"ZEES ART: {len([k for k in zee_manifest if k not in ('mulcher', 'lapsa')])} / {len(zees_data['species'])} species covered (+ mulcher, lapsa)")
    print(f"TOTAL MEDIA SIZE: {total_kb/1024:.2f} MB across {len(list(MEDIA_DIR.rglob('*.webp')))} WebP files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
