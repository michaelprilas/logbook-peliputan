#!/usr/bin/env python3
"""Sync Majalah GRYA editions (cover, link, reader count) from pkp.go.id.

Writes src/data/grya.json. Run with:  python3 scripts/sync_grya.py
If the site can't be reached, the existing JSON is kept unchanged.
"""
import html
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone, timedelta

SOURCE_URL = "https://pkp.go.id/produk/majalah-grya"
OUT_FILE = os.path.join(os.path.dirname(__file__), "..", "src", "data", "grya.json")

ROMAN = {"I": 1, "V": 5, "X": 10, "L": 50}


def roman_to_int(s):
    total, prev = 0, 0
    for ch in reversed(s.upper()):
        val = ROMAN.get(ch, 0)
        total = total - val if val < prev else total + val
        prev = max(prev, val)
    return total


def int_to_roman(n):
    out = ""
    for val, sym in [(50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]:
        while n >= val:
            out += sym
            n -= val
    return out


def edition_number(title):
    m = re.search(r"Edisi\s+(?:Ke[-\s]?)?([IVXL]+|\d+)\b", title, re.I)
    if not m:
        return None
    token = m.group(1)
    return int(token) if token.isdigit() else roman_to_int(token)


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (ArchivePeliputan GRYA sync)"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", "replace")


def parse(page):
    editions = []
    # Split by year headers so each card knows its year
    year_blocks = re.split(r'<h3 class="text-white">\s*(\d{4})\s*</h3>', page)
    for i in range(1, len(year_blocks), 2):
        year, block = year_blocks[i], year_blocks[i + 1]
        for card in re.findall(r'<div class="card shadow-sm">(.*?)Baca Online', block, re.S):
            cover = re.search(r'<img src="([^"]+)"', card)
            title = re.search(r'<p class="card-text[^"]*">\s*(.*?)\s*</p>', card, re.S)
            readers = re.search(r'ph-eye"></i>\s*([\d.,]+)', card)
            link = re.search(r'href="(https://pkp\.go\.id/produk/view/[^"]+)"', card)
            if not (title and link):
                continue
            raw_title = html.unescape(re.sub(r"\s+", " ", title.group(1))).strip()
            num = edition_number(raw_title)
            editions.append({
                "edisi": num,
                "judul": f"Majalah GRYA Edisi {int_to_roman(num)}" if num else raw_title,
                "judul_asli": raw_title,
                "tahun": year,
                "pembaca": int(re.sub(r"[.,]", "", readers.group(1))) if readers else 0,
                "sampul": cover.group(1) if cover else "",
                "link": link.group(1),
            })
    editions.sort(key=lambda e: (e["edisi"] is None, e["edisi"] or 0))
    return editions


def main():
    try:
        editions = parse(fetch(SOURCE_URL))
    except Exception as exc:  # network/SSL errors: keep the previous data
        print(f"[sync_grya] Gagal mengambil {SOURCE_URL}: {exc}. Data lama dipertahankan.")
        return 0
    if not editions:
        print("[sync_grya] Tidak ada edisi yang terbaca (struktur halaman mungkin berubah). Data lama dipertahankan.")
        return 0
    wib = timezone(timedelta(hours=7))
    data = {
        "sumber": SOURCE_URL,
        "disinkron": datetime.now(wib).strftime("%Y-%m-%dT%H:%M:%S+07:00"),
        "edisi": editions,
    }
    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    total = sum(e["pembaca"] for e in editions)
    print(f"[sync_grya] {len(editions)} edisi, total {total} pembaca -> src/data/grya.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
