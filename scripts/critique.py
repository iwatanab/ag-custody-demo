"""The automated half of the UI critique (docs/CRITIQUE.md).

Photographs routes at several widths and themes, signed in as the account
this app's PDS hosts, and checks every page for:

  errors     console errors and uncaught exceptions
  overflow   the page scrolling sideways
  surfaces   surfaces of 8,000 px² or more in the wrong theme: light panels in a dark theme,
             near-black panels in the light theme
  contrast   text below WCAG AA contrast against what it sits on
  targets    controls smaller than 24 by 24 px at phone width (WCAG 2.5.8)
  names      buttons and links with no accessible name
  column     on wider screens, anything of a screen outside its center column
             (Layout marks the screen and its column with data attributes)
  clipped    controls whose content does not fit them, such as a text button
             squeezed into an icon's slot (text shortened with an ellipsis
             on purpose, and a count placed over an icon's edge, are not)

Imagery tiles are replaced by labelled stand-ins, so each map renders the same
whether or not the imagery host can be reached.

Serve a web build first (`npm run build:web`, `node scripts/serve.mjs 8081`),
then:

    python3 scripts/critique.py                     # every route, phone and desktop, light and dark
    python3 scripts/critique.py / /search --widths phone --themes dim
    python3 scripts/critique.py --all-widths --all-themes

Writes screenshots, one contact sheet per width and theme, and report.md to
--out (default shots/critique). Exits 1 when any check fails.

Routes are chosen from the demo data without naming anything in it: Home,
Explore and its views, every account's profile (whose Work tab is the list
that account's own Home shows), Notifications, Chat (the list, a direct and a
group conversation, a new one and a draft), and the first record of every
collection.
"""
import argparse
import asyncio
import json
import os
import re
import sys

from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(__file__), '..')
WIDTHS = {'small': (360, 740), 'phone': (390, 844), 'tablet': (820, 1180), 'desktop': (1440, 960), 'wide': (1920, 1080)}
THEMES = ['light', 'dim', 'dark']


def demo(name):
    with open(os.path.join(ROOT, 'src/demo', name)) as f:
        return json.load(f)


def default_routes():
    records = demo('records.json')
    viewer = demo('pds.json')['accounts'][0]
    routes = ['/', '/search', '/locations', '/timeline', '/measurements', '/collections', '/lexicons', '/lexicons/org.hypercerts.claim.activity',
              '/settings', f'/timeline?of={viewer}', '/new', '/new/org.hypercerts.claim.activity']
    # Every account's profile: its Work tab is the work list its own Home would show (docs/PRINCIPLES.md, 4).
    routes += [f'/at/{did}' for did in demo('identities.json')]
    # Notifications, and chat: the list, a direct and a group conversation, a new one, and a draft to one account.
    chats = [s for s in demo('spaces.json') if viewer in s['members']]
    routes += ['/notifications', '/notifications?tab=answer', '/messages', '/messages/new']
    routes += [f"/messages/{s['authority']}/{s['key']}" for s in [next(s for s in chats if len(s['members']) == 2), next(s for s in chats if len(s['members']) > 2)]]
    others = [d for d in demo('identities.json') if d != viewer and not any(set(s['members']) == {viewer, d} for s in chats)]
    if others:
        routes.append(f'/messages/new?to={others[0]}')
    seen = set()
    for r in records:
        _, _, repo, collection, rkey = r['uri'].split('/', 4)
        if collection in seen or collection == 'app.certified.actor.profile':
            continue
        seen.add(collection)
        routes.append(f'/at/{repo}/{collection}/{rkey}')
    measured = [r for r in records if r['value']['$type'] == 'org.hypercerts.context.measurement' and r['value'].get('locations')]
    if measured:
        from urllib.parse import quote
        m = measured[0]['value']
        routes.append(f"/measurements?metric={quote(m['metric'])}&unit={quote(m['unit'])}")
        routes.append(f"/locations?metric={quote(m['metric'])}&unit={quote(m['unit'])}")
    claims = [r for r in records if r['value']['$type'] == 'org.hypercerts.claim.activity']
    if claims:
        routes.append(f"/new?about={claims[0]['uri']}")
        word = re.findall(r'[A-Za-z]{4,}', claims[0]['value']['title'])
        if word:
            routes.append(f'/search?q={word[0].lower()}')
    return routes


# Runs in the page. Returns the findings for one screen.
CHECKS = r"""
({phone, dark}) => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1} }
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
  const ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05) }
  const over = (fg, bg) => ({r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1})
  const visible = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0' }
  const content = el => !!el.closest('[data-content="true"]')
  const canvas = parse(getComputedStyle(document.documentElement).backgroundColor) || {r: 255, g: 255, b: 255, a: 1}
  const backdrop = el => {
    const layers = []
    for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor)
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break }
    }
    return layers.reverse().reduce((acc, c) => over(c, acc), canvas)
  }
  const label = el => (el.getAttribute('aria-label') || el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60)
  const out = {overflow: null, surfaces: [], contrast: [], targets: [], names: [], column: [], clipped: []}

  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.overflow = `${document.documentElement.scrollWidth}px wide in a ${window.innerWidth}px window`

  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || content(el)) continue
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const bg = parse(s.backgroundColor)
    if (bg && bg.a >= 0.9 && r.width * r.height >= 8000 && !s.backgroundImage.includes('url(')) {
      const L = lum(bg)
      if (dark ? L > 0.4 : L < 0.02) out.surfaces.push(`${el.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)} ${s.backgroundColor} "${label(el).slice(0, 30)}"`)
    }
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
    if (own) {
      const fg = parse(s.color)
      if (fg) {
        const back = backdrop(el)
        const cr = ratio(over(fg, back), back)
        const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 700
        const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5
        if (cr < need - 0.05) out.contrast.push(`${cr.toFixed(2)} < ${need} "${el.textContent.trim().slice(0, 40)}" ${s.color} on rgb(${Math.round(back.r)},${Math.round(back.g)},${Math.round(back.b)})`)
      }
    }
    const interactive = el.matches('a[href], button, input, textarea, [role=button], [role=link], [role=radio], [role=tab], [role=checkbox]')
    if (interactive) {
      if (!label(el) && !el.getAttribute('aria-labelledby') && !el.getAttribute('title') && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') out.names.push(`${el.tagName.toLowerCase()} ${el.outerHTML.slice(0, 80)}`)
      // Links inside a sentence are exempt (WCAG 2.5.8): their parent holds more text than they do.
      const parent = el.parentElement
      const inSentence = parent && (parent.innerText || '').trim().length > (el.innerText || '').trim().length + 1 && getComputedStyle(parent).display !== 'flex'
      if (phone && s.display !== 'inline' && !inSentence && (r.width < 24 || r.height < 24)) out.targets.push(`${Math.round(r.width)}x${Math.round(r.height)} "${label(el)}"`)
    }
  }
  // A screen keeps to its center column on wider screens. What a scroll view or a clipping box hides does not count.
  const cols = [...document.querySelectorAll('[data-column="center"]')].filter(visible).map(e => e.getBoundingClientRect())
  if (!phone && cols.length) {
    const left = Math.min(...cols.map(r => r.left)), right = Math.max(...cols.map(r => r.right))
    for (const screen of document.querySelectorAll('[data-screen]')) {
      for (const el of screen.querySelectorAll('*')) {
        if (!visible(el) || (el.closest('svg') && el.tagName.toLowerCase() !== 'svg')) continue
        const ownText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
        if (!ownText && !el.matches('a[href], button, input, textarea, img, svg, [role=button], [role=tab], [role=link]')) continue
        const r = el.getBoundingClientRect()
        let l = r.left, ri = r.right
        for (let p = el.parentElement; p && p !== screen; p = p.parentElement) {
          const s = getComputedStyle(p)
          if (s.position === 'fixed') { ri = l; break }
          if (s.overflowX !== 'visible') { const pr = p.getBoundingClientRect(); l = Math.max(l, pr.left); ri = Math.min(ri, pr.right) }
        }
        if (ri - l > 1 && (l < left - 2 || ri > right + 2)) out.column.push(`${Math.round(l)}–${Math.round(ri)} outside ${Math.round(left)}–${Math.round(right)} "${label(el) || el.tagName.toLowerCase()}"`)
      }
    }
  }
  // A control holds what it shows. Text that ends in an ellipsis on purpose
  // (numberOfLines) is shortened, not clipped: its full text is its name. A
  // decoration placed over the control's edge on purpose (an absolutely placed,
  // aria-hidden count on a nav icon) is not what the control shows.
  for (const el of document.querySelectorAll('a[href], button, [role=button], [role=tab], [role=link]')) {
    if (!visible(el) || content(el)) continue
    const cs = getComputedStyle(el)
    if (cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none')) continue
    const decorations = [...el.querySelectorAll('[aria-hidden="true"]')].filter(d => getComputedStyle(d).position === 'absolute')
    const shown = decorations.map(d => d.style.display)
    decorations.forEach(d => (d.style.display = 'none'))
    const over = el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2
    const size = `${el.clientWidth}x${el.clientHeight} holds ${el.scrollWidth}x${el.scrollHeight}`
    decorations.forEach((d, i) => (d.style.display = shown[i]))
    if (over) out.clipped.push(`${size} "${label(el)}"`)
  }
  for (const k of ['surfaces', 'contrast', 'targets', 'names', 'column', 'clipped']) out[k] = [...new Set(out[k])]
  return out
}
"""


def stand_in_tile(z, x, y):
    """A stand-in imagery tile, so a map can be judged where the imagery host cannot be reached."""
    import io
    from PIL import Image, ImageDraw
    shade = 58 + ((x + y) % 2) * 14
    img = Image.new('RGB', (256, 256), (shade, shade + 14, shade - 6))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 255, 255], outline=(shade + 22, shade + 34, shade + 12))
    d.text((8, 6), f'{z}/{x}/{y}', fill=(shade + 60, shade + 70, shade + 50))
    out = io.BytesIO()
    img.save(out, 'PNG')
    return out.getvalue()


TILE_URL = re.compile(r'/tile/(\d+)/(\d+)/(\d+)')


async def serve_tiles(route):
    m = TILE_URL.search(route.request.url)
    await route.fulfill(status=200, content_type='image/png', body=stand_in_tile(int(m[1]), int(m[3]), int(m[2])))


def slug(route):
    return (re.sub(r'[^a-zA-Z0-9]+', '-', route).lstrip('-').rstrip('-') or 'index')[:90]


async def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument('routes', nargs='*')
    cli.add_argument('--base', default='http://localhost:8081')
    cli.add_argument('--widths', default='phone,desktop')
    cli.add_argument('--themes', default='light,dark')
    cli.add_argument('--all-widths', action='store_true')
    cli.add_argument('--all-themes', action='store_true')
    cli.add_argument('--full', action='store_true', help='capture whole pages, not the first screen')
    cli.add_argument('--out', default=os.path.join(ROOT, 'shots/critique'))
    args = cli.parse_args()
    widths = list(WIDTHS) if args.all_widths else args.widths.split(',')
    themes = THEMES if args.all_themes else args.themes.split(',')
    routes = args.routes or default_routes()
    viewer = demo('pds.json')['accounts'][0]
    os.makedirs(args.out, exist_ok=True)
    findings = []
    shots = {}

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])

        async def visit(ctx, route, wname, theme, signed_in=True):
            page = await ctx.new_page()
            await page.route(TILE_URL, serve_tiles)
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(str(e)))
            await page.goto(args.base + route, wait_until='networkidle')
            await page.wait_for_timeout(500)
            path = os.path.join(args.out, f'{slug(route) if signed_in else "signed-out"}-{wname}-{theme}.png')
            await page.screenshot(path=path, full_page=args.full)
            shots.setdefault((wname, theme), []).append((route if signed_in else 'signed out', path))
            result = await page.evaluate(CHECKS, {'phone': WIDTHS[wname][0] < 500, 'dark': theme != 'light'})
            result['errors'] = errors
            findings.append({'route': route if signed_in else 'signed out', 'width': wname, 'theme': theme, **result})
            await page.close()

        for theme in themes:
            # The operating system says the opposite of the app's theme, so a
            # page that follows the system instead of the app shows it.
            os_scheme = 'light' if theme != 'light' else 'dark'
            mode = 'light' if theme == 'light' else 'dark'
            dark_theme = theme if theme != 'light' else 'dim'
            for wname in widths:
                w, h = WIDTHS[wname]
                for signed_in in (False, True):
                    ctx = await browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, color_scheme=os_scheme)
                    session = json.dumps({'did': viewer}) if signed_in else 'null'
                    await ctx.add_init_script(f"""
                        localStorage.setItem('appearance.colorMode', JSON.stringify('{mode}'));
                        localStorage.setItem('appearance.darkTheme', JSON.stringify('{dark_theme}'));
                        localStorage.setItem('session', {json.dumps(session)});
                    """)
                    for route in (routes if signed_in else ['/']):
                        await visit(ctx, route, wname, theme, signed_in)
                    await ctx.close()
        await browser.close()

    contact_sheets(shots, args.out)
    failed = report(findings, args.out)
    sys.exit(1 if failed else 0)


def contact_sheets(shots, out):
    from PIL import Image, ImageDraw
    for (wname, theme), items in shots.items():
        thumbs = []
        for route, path in items:
            img = Image.open(path)
            scale = 300 / img.width if img.width > 600 else 200 / img.width
            img = img.resize((int(img.width * scale), int(min(img.height, img.width * 2.2) * scale)))
            tile = Image.new('RGB', (img.width, img.height + 18), '#777')
            tile.paste(img, (0, 18))
            ImageDraw.Draw(tile).text((4, 3), route[:48], fill='white')
            thumbs.append(tile)
        cols = 6 if thumbs[0].width <= 200 else 4
        tw, th = max(t.width for t in thumbs), max(t.height for t in thumbs)
        rows = (len(thumbs) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * (tw + 8) + 8, rows * (th + 8) + 8), '#444')
        for i, t in enumerate(thumbs):
            sheet.paste(t, (8 + (i % cols) * (tw + 8), 8 + (i // cols) * (th + 8)))
        sheet.save(os.path.join(out, f'sheet-{wname}-{theme}.png'))


def report(findings, out):
    checks = ['errors', 'overflow', 'surfaces', 'contrast', 'targets', 'names', 'column', 'clipped']
    lines = ['# Critique report', '', f'{len(findings)} screens checked.', '', '| Check | Screens failing |', '| --- | --- |']
    failing = {c: [f for f in findings if f.get(c)] for c in checks}
    for c in checks:
        lines.append(f'| {c} | {len(failing[c])} |')
    for c in checks:
        if not failing[c]:
            continue
        lines += ['', f'## {c}', '']
        for f in failing[c]:
            detail = f[c] if isinstance(f[c], list) else [f[c]]
            lines.append(f"- `{f['route']}` {f['width']} {f['theme']}: " + '; '.join(str(d) for d in detail[:6]) + (f' (+{len(detail) - 6} more)' if len(detail) > 6 else ''))
    with open(os.path.join(out, 'report.md'), 'w') as fh:
        fh.write('\n'.join(lines) + '\n')
    print('\n'.join(lines[:12]))
    print(f'\nFull report: {os.path.join(out, "report.md")}')
    return any(failing[c] for c in checks)


if __name__ == '__main__':
    asyncio.run(main())
