#!/usr/bin/env python3
"""Builds the website page.

src/app.html is the whole app in one file, written the way a Claude artifact is (title, styles, markup and script, no <html> shell).
This wraps it into public/index.html and stamps a build id, so open pages notice a new day's lessons and reload themselves.

    python3 tools/build.py
"""
import json, pathlib, re, time

root = pathlib.Path(__file__).resolve().parent.parent
src = (root / "src" / "app.html").read_text(encoding="utf-8")
build = time.strftime("%Y%m%d-%H%M%S", time.gmtime())

def cut(pattern):
    """Take the first match out of the source and return it."""
    global src
    m = re.search(pattern, src, re.S)
    assert m, pattern
    src = src[:m.start()] + src[m.end():]
    return m

title = cut(r"<title>(.*?)</title>\n?").group(1)
cut(r'<meta name="claude:[^>]*>\n?')
fonts = cut(r'<link rel="stylesheet" href="[^"]+">\n?').group(0).strip()
style = cut(r"<style>.*?</style>\n?").group(0).strip()
assert src.count('var BUILD = "dev";') == 1
body = src.replace('var BUILD = "dev";', 'var BUILD = "%s";' % build).strip()

head = "\n".join([
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '<meta name="robots" content="noindex, nofollow">',
    '<meta name="theme-color" content="#EEF7F8" media="(prefers-color-scheme: light)">',
    '<meta name="theme-color" content="#0F2329" media="(prefers-color-scheme: dark)">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="School Days">',
    "<title>" + title + "</title>",
    '<link rel="manifest" href="manifest.webmanifest">',
    '<link rel="icon" href="icon-192.png">',
    '<link rel="apple-touch-icon" href="icon-180.png">',
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    fonts,
    "<style>*{box-sizing:border-box}html,body{margin:0}[hidden]{display:none!important}img{max-width:100%}</style>",
    style,
    "<style>.app{padding-bottom:max(10px,env(safe-area-inset-bottom,0px))}</style>",
    "</head>",
    "<body>",
])
(root / "public" / "index.html").write_text(head + "\n" + body + "\n</body>\n</html>\n", encoding="utf-8")
(root / "public" / "version.json").write_text(json.dumps({"v": build}) + "\n", encoding="utf-8")
print("built public/index.html", build)
