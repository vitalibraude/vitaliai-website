"""Apply the shared vitaliAI header + footer to every public page.

Usage (from the site folder):  python tools/apply_layout.py

Each page gets:
  * <link> to assets/site.css and the favicon
  * the shared header between <!--HEADER--> ... <!--/HEADER-->
  * the shared footer between <!--FOOTER--> ... <!--/FOOTER-->
  * assets/site.js + accessibility.js before </body>
Old one-off navs/footers are replaced the first time; after that the markers
make the script safe to run again whenever the menu changes.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

NAV = [
    ("services.html", "Services"),
    ("work.html", "Our work"),
    ("pricing.html", "Pricing"),
    ("about.html", "About"),
    ("blog/index.html", "Blog"),
]

# Pages that should get the layout (redirect stubs are excluded on purpose).
PAGES = [
    "index.html", "services.html", "work.html", "pricing.html", "about.html", "contact.html",
    "free-audit.html", "book-consultation.html", "roi-calculator.html",
    "privacy.html", "terms.html", "thank-you.html", "404.html",
    "blog/index.html",
] + sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "blog").glob("*.html") if p.name != "index.html")

# Which nav item is highlighted for a page.
ACTIVE = {
    "services.html": "services.html",
    "pricing.html": "pricing.html",
    "book-consultation.html": "pricing.html",
    "work.html": "work.html",
    "free-audit.html": "services.html",
    "roi-calculator.html": "services.html",
    "about.html": "about.html",
}


def header(prefix, page):
    active = ACTIVE.get(page, "blog/index.html" if page.startswith("blog/") else None)
    items = []
    for href, label in NAV:
        cur = ' aria-current="page"' if href == active else ""
        items.append(f'<li><a href="{prefix}{href}"{cur}>{label}</a></li>')
    cur = ' aria-current="page"' if page == "contact.html" else ""
    items.append(f'<li><a class="sh-cta" href="{prefix}contact.html"{cur}>Contact us</a></li>')
    return (
        "<!--HEADER-->\n"
        '<header class="site-header">\n'
        '  <div class="sh-inner">\n'
        f'    <a class="sh-brand" href="{prefix}index.html">vitali<span>AI</span></a>\n'
        '    <nav aria-label="Main">\n'
        '      <ul class="sh-links">\n        ' + "\n        ".join(items) + "\n"
        "      </ul>\n"
        "    </nav>\n"
        '    <button class="sh-toggle" type="button" aria-label="Open menu" aria-expanded="false">&#9776;</button>\n'
        "  </div>\n"
        "</header>\n"
        "<!--/HEADER-->"
    )


def footer(p):
    return f"""<!--FOOTER-->
<footer class="site-footer">
  <div class="sf-inner">
    <div class="sf-about">
      <div class="sf-brand">vitali<span>AI</span></div>
      <p>We bring AI into the everyday processes of traditional businesses, from clinics and restaurants to manufacturers and professional firms.</p>
      <p class="sf-contact">
        <a href="mailto:info@aoeua.com">info@aoeua.com</a><br>
        <a href="tel:+447778924382">+44 7778 924382</a> &middot; <a href="https://wa.me/447778924382" rel="noopener">WhatsApp</a><br>
        <span>London NW8 9HD, United Kingdom</span>
      </p>
    </div>
    <div>
      <h4>Services</h4>
      <ul>
        <li><a href="{p}services.html#automation">AI process implementation</a></li>
        <li><a href="{p}services.html#websites">Websites &amp; SEO</a></li>
        <li><a href="{p}pricing.html">Pricing</a></li>
        <li><a href="{p}free-audit.html">Free website audit</a></li>
        <li><a href="{p}roi-calculator.html">ROI calculator</a></li>
      </ul>
    </div>
    <div>
      <h4>Company</h4>
      <ul>
        <li><a href="{p}about.html">About</a></li>
        <li><a href="{p}work.html">Our work</a></li>
        <li><a href="{p}blog/index.html">Blog</a></li>
        <li><a href="{p}book-consultation.html">Book a consultation</a></li>
        <li><a href="{p}contact.html">Contact</a></li>
      </ul>
    </div>
    <div>
      <h4>Legal</h4>
      <ul>
        <li><a href="{p}privacy.html">Privacy policy</a></li>
        <li><a href="{p}terms.html">Terms of service</a></li>
      </ul>
    </div>
  </div>
  <div class="sf-legal">
    <span>&copy; <span data-year>2026</span> vitaliAI &middot; aoeua.com</span>
    <span>Questions? <a href="mailto:info@aoeua.com">info@aoeua.com</a> &middot; <a href="tel:+447778924382">+44 7778 924382</a></span>
  </div>
</footer>
<!--/FOOTER-->"""


def apply(page):
    path = ROOT / page
    html = path.read_text(encoding="utf-8")
    prefix = "../" * page.count("/")
    orig = html

    # 1. Stylesheet + favicon in <head>
    if "assets/site.css" not in html:
        html = html.replace(
            "</head>",
            f'<link rel="icon" type="image/svg+xml" href="{prefix}favicon.svg">\n'
            f'<link rel="stylesheet" href="{prefix}assets/site.css">\n</head>', 1)
    # drop the old empty/dynamic favicon used by the fireworks script
    html = re.sub(r'\s*<link rel="icon" id="dynFavicon"[^>]*>', "", html)

    # 2. Header
    if "<!--HEADER-->" in html:
        html = re.sub(r"<!--HEADER-->.*?<!--/HEADER-->", lambda m: header(prefix, page), html, count=1, flags=re.S)
    else:
        m = re.search(r"<body[^>]*>\s*(<nav\b.*?</nav>)", html, flags=re.S)
        if not m:
            sys.exit(f"{page}: no header markers and no leading <nav> to replace")
        html = html[:m.start(1)] + header(prefix, page) + html[m.end(1):]

    # 3. Footer
    if "<!--FOOTER-->" in html:
        html = re.sub(r"<!--FOOTER-->.*?<!--/FOOTER-->", lambda m: footer(prefix), html, count=1, flags=re.S)
    else:
        found = list(re.finditer(r"<footer\b.*?</footer>", html, flags=re.S))
        if found:
            m = found[-1]
            html = html[:m.start()] + footer(prefix) + html[m.end():]
        else:
            html = html.replace("</body>", footer(prefix) + "\n</body>", 1)

    # 4. Scripts: no fireworks, shared script + accessibility widget once each
    html = re.sub(r'<script src="(?:\.\./|/)?sparkles\.js"></script>', "", html)
    html = re.sub(r'<script src="(?:\.\./|/)?accessibility\.js"></script>', "", html)
    html = re.sub(r'<script src="(?:\.\./)*assets/site\.js"></script>', "", html)
    html = html.replace(
        "</body>",
        f'<script src="{prefix}assets/site.js"></script>\n<script src="{prefix}accessibility.js"></script>\n</body>', 1)

    if html != orig:
        path.write_text(html, encoding="utf-8", newline="\n")
        print("updated ", page)
    else:
        print("ok      ", page)


if __name__ == "__main__":
    missing = [p for p in PAGES if not (ROOT / p).exists()]
    if missing:
        sys.exit("missing pages: " + ", ".join(missing))
    for page in PAGES:
        apply(page)
