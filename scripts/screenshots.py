"""Screenshots of the web build at phone, tablet and desktop widths.

Run the web export and `node scripts/serve.mjs 8081` first, then:

    python3 scripts/screenshots.py [route ...] [--themes light,dim] [--out shots]

Each route is saved per width and theme. Console errors are printed.
"""
import argparse
import asyncio
import os
import re

from playwright.async_api import async_playwright

WIDTHS = {'phone': (390, 844), 'tablet': (1024, 1180), 'desktop': (1440, 960)}


async def main():
    p = argparse.ArgumentParser()
    p.add_argument('routes', nargs='*', default=['/'])
    p.add_argument('--themes', default='light')
    p.add_argument('--widths', default='phone,tablet,desktop')
    p.add_argument('--out', default='shots')
    p.add_argument('--full', action='store_true', help='capture the whole page, not the viewport')
    p.add_argument('--base', default='http://localhost:8081')
    args = p.parse_args()
    os.makedirs(args.out, exist_ok=True)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        for theme in args.themes.split(','):
            for wname in args.widths.split(','):
                w, h = WIDTHS[wname]
                ctx = await browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                                                color_scheme='dark' if theme != 'light' else 'light')
                await ctx.add_init_script(f"""
                    localStorage.setItem('appearance.colorMode', '{'light' if theme == 'light' else 'dark'}');
                    localStorage.setItem('appearance.darkTheme', '{theme if theme != 'light' else 'dim'}');
                """)
                for route in args.routes:
                    page = await ctx.new_page()
                    errors = []
                    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    await page.goto(args.base + route, wait_until='networkidle')
                    await page.wait_for_timeout(600)
                    name = re.sub(r'[^a-zA-Z0-9]+', '-', route).strip('-') or 'home'
                    path = f'{args.out}/{name[:80]}-{wname}-{theme}.png'
                    await page.screenshot(path=path, full_page=args.full)
                    print(path, ('ERRORS: ' + ' | '.join(errors[:3])) if errors else '')
                    await page.close()
                await ctx.close()
        await browser.close()


asyncio.run(main())
