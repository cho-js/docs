#!/usr/bin/env python3
"""Check the pages of a language against the English ones.

    python3 scripts/check-locale.py zh [path-prefix ...]

A translated page keeps everything that is not prose: its code blocks, the ids
of its headings, the targets of its links, its includes and the keys of its
frontmatter. This reports each page where one of them differs, and each page
that still has sentences of the English page. With path prefixes ("guide/", "web/routing.md"),
only those pages are checked.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "docs"
FENCE = re.compile(r"^\s*(`{3,}|~{3,})")


def split(text):
    """The code blocks of a page, and its lines outside them."""
    blocks, prose, fence, current = [], [], None, []
    for line in text.split("\n"):
        found = FENCE.match(line)
        if fence is None and found:
            fence = found.group(1)
            current = [line]
        elif fence is not None:
            current.append(line)
            if found and found.group(1)[0] == fence[0] and len(found.group(1)) >= len(fence) and line.strip() == found.group(1):
                blocks.append("\n".join(current))
                fence = None
        else:
            prose.append(line)
    return blocks, prose


def facts(text, locale=None):
    blocks, prose = split(text)
    body = "\n".join(prose)
    prefix = f"/{locale}" if locale else ""
    links = re.findall(r"""(?:\]\(|href="|withBase\(['"])([^)"'\s]+)""", body)
    if locale:
        links = [link[len(prefix):] if link.startswith(prefix + "/") else link for link in links]
    front = re.match(r"---\n(.*?)\n---\n", text, re.S)
    return {
        "code blocks": blocks,
        "heading ids": re.findall(r"^#{2,6} .*\{#([^}]+)\}\s*$", body, re.M),
        "heading levels": [len(m) for m in re.findall(r"^(#{1,6}) ", body, re.M)],
        "links": sorted(links),
        "includes": [line.strip() for line in prose if line.lstrip().startswith("<<<")],
        "frontmatter keys": re.findall(r"^([A-Za-z]+):", front.group(1), re.M) if front else [],
        "containers": [line.split()[1] if len(line.split()) > 1 else "" for line in prose if line.startswith(":::")],
    }


def sentences(text, locale=None):
    """The lines of prose of a page that read as a sentence: five words or
    more outside code, ids and link targets."""
    found = []
    # A script and a <pre> are code, as a fenced block is.
    prose = re.sub(r"<(script|pre)\b.*?</\1>", "", "\n".join(split(text)[1]), flags=re.S)
    for line in prose.split("\n"):
        line = re.sub(r"\s*\{#[^}]+\}\s*$", "", line.strip())
        if locale:
            line = re.sub(rf"""((?:\]\(|href="|withBase\(['"])){re.escape('/' + locale)}/""", r"\1/", line)
        # The text of a link may be the English title of its target, which
        # locale-titles.py translates: it does not count.
        words = re.sub(r"`[^`]*`|\[[^\]]*\]\([^)]*\)|<[^>]*>", " ", line)
        if not line.startswith(("<<<", "import ", "const ", "description:")) and len(re.findall(r"[a-z]{2,}", words)) >= 5:
            found.append(line)
    return found


def untranslated(text, english, locale):
    """The sentences of a page that are word for word those of the English one."""
    theirs = set(sentences(english))
    return [line for line in sentences(text, locale) if line in theirs]


def main():
    locale, prefixes = sys.argv[1], sys.argv[2:]
    problems = 0
    for page in sorted((ROOT / locale).rglob("*.md")):
        relative = page.relative_to(ROOT / locale)
        if prefixes and not any(str(relative).startswith(p) for p in prefixes):
            continue
        english = ROOT / relative
        if not english.exists():
            print(f"{relative}: no English page"); problems += 1; continue
        text = page.read_text(encoding="utf-8")
        ours, theirs = facts(text, locale), facts(english.read_text(encoding="utf-8"))
        # The English page has no ids on its headings: compare the count only.
        theirs["heading ids"] = ours["heading ids"] if len(ours["heading ids"]) == len(
            [n for n in theirs["heading levels"] if n > 1]) else ["<one id per heading>"]
        # "../.vitepress" is one folder deeper in a language.
        ours["links"] = [l for l in ours["links"]]
        for name in ours:
            if ours[name] != theirs[name]:
                problems += 1
                if name == "code blocks":
                    count = sum(1 for a, b in zip(ours[name], theirs[name]) if a != b) + abs(len(ours[name]) - len(theirs[name]))
                    print(f"{relative}: {count} code block(s) differ from the English page")
                else:
                    missing = [x for x in theirs[name] if x not in ours[name]][:4]
                    extra = [x for x in ours[name] if x not in theirs[name]][:4]
                    print(f"{relative}: {name} differ; missing {missing}, unexpected {extra}")
        left = untranslated(text, english.read_text(encoding="utf-8"), locale)
        if left:
            problems += 1
            print(f"{relative}: {len(left)} line(s) still in English, first: {left[0][:70]!r}")
    print(f"{locale}: {problems} problem(s)")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
