# aoeua.com

Static website for **vitaliAI**: AI process implementation for traditional businesses, plus websites and SEO.
Served by GitHub Pages from the `main` branch (custom domain in `CNAME`).

## Structure
- `*.html` – site pages (some retired pages are small redirects)
- `blog/` – articles
- `assets/site.css`, `assets/site.js` – shared styles, mobile menu and form handler
- `accessibility.js` – accessibility widget

## Editing the menu or footer
The header and footer are shared. Change them in `tools/apply_layout.py`, then run:

```
python tools/apply_layout.py
```

## Publishing
Commit and push to `main`. GitHub Pages updates the live site within a minute or two.
