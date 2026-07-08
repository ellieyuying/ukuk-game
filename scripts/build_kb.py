# -*- coding: utf-8 -*-
"""
Build the frozen KB (kb.json) from EVP词汇资源.xlsx.

Columns (inferred, headers are Chinese):
  0 headword   1 pos   2 entry(sense form)   3 grammar tag
  4 CEFR level 5 definition   6 dictionary example   7 learner example

Guardrail: this is the ONLY source of vocab facts shown at runtime.
The runtime LLM may only reference entries by `id`; the frontend renders
word / pos / cefr / definition / examples from this file.
"""
import json
import os
import re
import unicodedata
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
XLSX = os.path.join(ROOT, "EVP词汇资源.xlsx")
OUT_DIR = os.path.join(HERE, "out")
OUT = os.path.join(OUT_DIR, "kb.json")

VALID_LEVELS = {"A1", "A2", "B1", "B2", "C1", "C2"}

# Usage/register metadata tags that are NOT part of the word and must be
# stripped from the displayed entry. Sense hints like (PERSON)/(MONEY) and
# phrase-skeleton parts like (sth)/(be) are deliberately NOT listed here.
META_TAGS = {
    "IDIOM", "FORMAL", "INFORMAL", "OFFENSIVE", "SLANG", "LITERARY",
    "HUMOROUS", "OLD USE", "OLD-FASHIONED", "DISAPPROVING", "APPROVING",
    "SAYING", "TRADEMARK", "ABBREVIATION", "NOT STANDARD", "FIGURATIVE",
    "MAINLY US", "MAINLY UK",
}


def clean_entry(entry):
    """Remove usage/register metadata tags (e.g. '(IDIOM)') from an entry,
    keeping sense hints and phrase-skeleton parentheticals."""
    def repl(m):
        return "" if m.group(1).strip().upper() in META_TAGS else m.group(0)
    entry = re.sub(r"\(([^)]*)\)", repl, entry)
    entry = re.sub(r"\s{2,}", " ", entry).strip()
    return entry


def clean(v):
    if v is None:
        return None
    s = str(v).strip()
    if s == "" or s == "NaN":
        return None
    return s


def slugify(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = text.lower()
    text = re.sub(r"\(idiom\)", "", text)
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "entry"


def split_examples(*cells):
    out = []
    for c in cells:
        c = clean(c)
        if not c:
            continue
        # some cells pack multiple sentences separated by newlines
        for part in re.split(r"[\n\r]+", c):
            part = part.strip()
            if part and part not in out:
                out.append(part)
    return out


def main():
    wb = openpyxl.load_workbook(XLSX, read_only=True)
    ws = wb["Sheet1"]

    # dedup key -> entry; phrases repeat under each component word
    senses = {}
    used_ids = set()
    dropped_level = 0
    stripped_tag = 0
    stripped_samples = []
    n = 0

    for r in ws.iter_rows(min_row=2, values_only=True):
        n += 1
        word = clean(r[0])
        pos = clean(r[1])
        entry = clean(r[2])
        if entry:
            cleaned = clean_entry(entry)
            if cleaned != entry:
                stripped_tag += 1
                if len(stripped_samples) < 5:
                    stripped_samples.append((entry, cleaned))
                entry = cleaned
        gram = clean(r[3])
        cefr = clean(r[4])
        definition = clean(r[5])
        examples = split_examples(r[6], r[7])

        if not entry or not cefr or not definition:
            continue
        if cefr not in VALID_LEVELS:
            dropped_level += 1
            continue

        key = (entry, pos, cefr, definition)
        if key in senses:
            # same sense listed under another headword: record the extra word
            if word and word not in senses[key]["words"]:
                senses[key]["words"].append(word)
            continue

        # assign a stable, unique id
        base = f"{slugify(entry)}-{cefr.lower()}"
        sid = base
        i = 2
        while sid in used_ids:
            sid = f"{base}-{i}"
            i += 1
        used_ids.add(sid)

        senses[key] = {
            "id": sid,
            "words": [word] if word else [],
            "word": word,          # primary headword
            "pos": pos,
            "entry": entry,
            "gram": gram,
            "cefr": cefr,
            "definition": definition,
            "examples": examples,
        }

    entries = list(senses.values())

    # indexes
    by_level = {}
    by_pos = {}
    by_word = {}
    for e in entries:
        by_level.setdefault(e["cefr"], []).append(e["id"])
        if e["pos"]:
            by_pos.setdefault(e["pos"], []).append(e["id"])
        for w in e["words"]:
            by_word.setdefault(w.lower(), []).append(e["id"])

    kb = {
        "meta": {
            "source": "EVP词汇资源.xlsx",
            "rows_read": n,
            "sense_count": len(entries),
            "dropped_bad_level": dropped_level,
        },
        "index": {
            "by_level": {k: len(v) for k, v in by_level.items()},
            "by_pos": {k: len(v) for k, v in by_pos.items()},
        },
        "entries": entries,
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(kb, f, ensure_ascii=False, indent=None)

    size_mb = os.path.getsize(OUT) / 1024 / 1024

    # ---- report ----
    print(f"rows read            : {n}")
    print(f"unique senses (KB)   : {len(entries)}")
    print(f"dropped bad level    : {dropped_level}")
    print(f"entries w/ tag stripped: {stripped_tag}")
    for raw, cl in stripped_samples:
        print(f"    '{raw}'  ->  '{cl}'")
    leftover = [e['entry'] for e in entries if '(IDIOM)' in e['entry']]
    print(f"leftover '(IDIOM)'   : {len(leftover)}")
    print(f"kb.json size         : {size_mb:.2f} MB")
    print(f"by CEFR level        : {json.dumps({k: len(v) for k, v in sorted(by_level.items())}, ensure_ascii=False)}")
    print(f"by POS               : {json.dumps({k: len(v) for k, v in sorted(by_pos.items(), key=lambda x:-len(x[1]))}, ensure_ascii=False)}")
    print()
    print("--- 6 sample entries ---")
    for e in entries[:3] + entries[len(entries)//2: len(entries)//2 + 3]:
        print(json.dumps(e, ensure_ascii=False)[:300])


if __name__ == "__main__":
    main()
