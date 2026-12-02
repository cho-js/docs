#!/usr/bin/env python3
"""Start the pages of a language: python3 scripts/locale-skeleton.py zh

Copies every English page that is translated (not the API pages, the blog or
the press kit) to docs/<locale>/, ready for a translator:

- every heading gets the id it has in English, as "## Title {#the-id}", so the
  links to a section keep working when the title is translated;
- every link to a translated page gets the folder of the language.

It needs a build of the English site (npm run build): the ids are read from it.
A page that already exists in the language is left as it is.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "docs"
DIST = ROOT / ".vitepress" / "dist"
SECTIONS = ["guide", "di", "web", "adapters", "recipes", "command", "message", "reference", "advanced"]
SINGLE = ["index.md", "about.md", "contact.md", "support.md"]
TRANSLATED = set(SECTIONS) | {name[:-3] for name in SINGLE if name != "index.md"}
FENCE = re.compile(r"^\s*(`{3,}|~{3,})")


def pages():
    for name in SINGLE:
        yield ROOT / name
    for section in SECTIONS:
        yield from sorted((ROOT / section).rglob("*.md"))


def lines_outside_code(text):
    """Yield (index, line, in_code) for each line."""
    fence = None
    for index, line in enumerate(text.split("\n")):
        found = FENCE.match(line)
        if found:
            mark = found.group(1)
            if fence is None:
                fence = mark[0] * len(mark)
                yield index, line, True
                continue
            if mark[0] == fence[0] and len(mark) >= len(fence) and line.strip() == mark:
                fence = None
                yield index, line, True
                continue
        yield index, line, fence is not None


def localize_links(line, locale):
    def swap(match):
        before, path = match.group(1), match.group(2)
        first = path.strip("/").split("/")[0].split("#")[0]
        if path == "/" or path.startswith("/#") or first in TRANSLATED:
            return f"{before}/{locale}{path}"
        return match.group(0)
    return re.sub(r"""(\]\(|href="|withBase\(['"])(/[^)"'\s]*)""", swap, line)


def skeleton(page, locale):
    relative = page.relative_to(ROOT)
    text = page.read_text(encoding="utf-8")
    html = DIST / relative.with_suffix(".html")
    # A heading written in Markdown has tabindex="-1"; one of a component has not.
    ids = re.findall(r'<h[2-6] id="([^"]*)" tabindex="-1"', html.read_text(encoding="utf-8"))
    out, headings = [], 0
    for _, line, in_code in lines_outside_code(text):
        if not in_code:
            line = localize_links(line, locale)
            # The page is one folder deeper than the English one.
            line = re.sub(r"""(['"])\.\./\.vitepress/""", r"\1../../.vitepress/", line)
            if re.match(r"^#{2,6} ", line):
                if headings >= len(ids):
                    raise SystemExit(f"{relative}: more headings than ids in the build")
                if not re.search(r"\{#[^}]+\}\s*$", line):
                    line = f"{line.rstrip()} {{#{ids[headings]}}}"
                headings += 1
        out.append(line)
    if relative.name != "index.md" or relative.parent != pathlib.Path("."):
        if headings != len(ids):
            raise SystemExit(f"{relative}: {headings} headings, {len(ids)} ids in the build")
    return "\n".join(out)


def main():
    locale = sys.argv[1]
    made = 0
    for page in pages():
        target = ROOT / locale / page.relative_to(ROOT)
        if target.exists():
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(skeleton(page, locale), encoding="utf-8")
        made += 1
    print(f"{locale}: {made} pages written")


if __name__ == "__main__":
    main()
