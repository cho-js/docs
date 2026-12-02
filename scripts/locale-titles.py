#!/usr/bin/env python3
"""Give the links of a language the translated titles of their targets.

    python3 scripts/locale-titles.py zh

A translator leaves a link whose text is the English title of its target as
it is: "[Serve a book as JSON](/zh/web/quick-start)". This replaces such a text
with the title of the translated page, so that a page has one name everywhere.
Run it again whenever a translated title changes: it also follows a title that
was replaced before, from the record it keeps in docs/<locale>/.titles.json.
"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "docs"


def title(file):
    found = re.search(r"^# (.+)$", file.read_text(encoding="utf-8"), re.M)
    return re.sub(r"\s*\{#[^}]*\}\s*$", "", found.group(1)).strip() if found else None


def main():
    locale = sys.argv[1]
    base = ROOT / locale
    record_file = base / ".titles.json"
    record = json.loads(record_file.read_text(encoding="utf-8")) if record_file.exists() else {}
    names = {}  # address of a page -> (texts that name it, its title now)
    for page in sorted(base.rglob("*.md")):
        relative = page.relative_to(base)
        english = ROOT / relative
        if not english.exists():
            continue
        route = "/" + str(relative.with_suffix("")).replace("\\", "/")
        route = re.sub(r"/index$", "/", route)
        now, old = title(page), title(english)
        if now and old and route != "/":
            names[f"/{locale}{route}"] = ({old, *record.get(route, [])}, now)
            record[route] = sorted({*record.get(route, []), now} - {old})
    changed = 0
    for page in sorted(base.rglob("*.md")):
        text = page.read_text(encoding="utf-8")

        def swap(match):
            words, target = match.group(1), match.group(2)
            known = names.get(target.split("#")[0])
            if known and words in known[0] and words != known[1]:
                return f"[{known[1]}]({target})"
            return match.group(0)

        new = re.sub(r"\[([^\]\n]+)\]\(([^)\s]+)\)", swap, text)
        if new != text:
            page.write_text(new, encoding="utf-8")
            changed += 1
    record_file.write_text(json.dumps(record, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(f"{locale}: {changed} pages changed")


if __name__ == "__main__":
    main()
