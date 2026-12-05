"""Smoke test: every kind of write and its undo, done once in a browser the
way a person would, at phone width and then at desktop width. A step fails
if it cannot be done or does not show its result; the run fails on any
failed step and on any page error or console error.

    python3 scripts/smoke.py            # needs the web build served on :8081

Records are picked from the demo data by type and owner, never by name.
"""
import asyncio
import datetime
import json
import os
import re
import sys

from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(__file__), '..')
BASE = os.environ.get('BASE', 'http://localhost:8081')
TILE = re.compile(r'/tile/\d+/\d+/\d+')


def demo(name):
    with open(os.path.join(ROOT, 'src/demo', name)) as f:
        return json.load(f)


records = demo('records.json')
pds = demo('pds.json')
viewer = pds['accounts'][0]
handle = demo('identities.json')[viewer]['handle']
password = pds['passwords'][viewer]
mine = [r for r in records if r['uri'].startswith(f'at://{viewer}/')]
cited = {u for r in records if not r['uri'].startswith(f'at://{viewer}/') for u in re.findall(r'at://[^"\']+', json.dumps(r['value']))}
# A measurement of the viewer's that no other account cites, and one of its records that others do.
loose = next(r for r in mine if r['value']['$type'] == 'org.hypercerts.context.measurement' and r['uri'] not in cited)
claim = next(r for r in mine if r['value']['$type'] == 'org.hypercerts.claim.activity' and r['uri'] in cited)
href = lambda r: r['uri'].replace('at://', '/at/')


async def run(width):
    results, errors = [], []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        ctx = await browser.new_context(viewport={'width': width, 'height': 900}, has_touch=width < 800, accept_downloads=True)
        await ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE)
        page = await ctx.new_page()
        await page.route(TILE, lambda route: route.fulfill(status=204, body=b''))
        page.on('pageerror', lambda e: errors.append(f'page error: {e}'))
        page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)

        def visible(locator):
            return locator.locator('visible=true').first

        async def press(locator):
            el = visible(locator)
            await el.wait_for(state='visible', timeout=8000)
            await el.scroll_into_view_if_needed()
            await el.evaluate('el => el.click()')
            await page.wait_for_timeout(350)

        async def shows(locator, timeout=4000):
            await visible(locator).wait_for(state='visible', timeout=timeout)

        async def gone(locator, timeout=4000):
            await locator.locator('visible=true').first.wait_for(state='detached', timeout=timeout)

        async def step(name, body):
            try:
                await body()
                results.append((name, True, ''))
            except Exception as e:  # a step that cannot be done fails, and the run goes on
                results.append((name, False, str(e).splitlines()[0][:160]))

        toast = lambda text: page.get_by_role('status').filter(has_text=re.compile(text))
        undo = lambda: page.get_by_role('button', name='Undo', exact=True)

        await page.goto(BASE + '/', wait_until='networkidle')

        async def sign_in():
            await press(page.get_by_role('button', name=f'Use @{handle}'))
            await page.get_by_label('Password', exact=True).fill(password + 'x')
            await press(page.get_by_role('button', name='Sign in', exact=True))
            await shows(page.get_by_text(f'Incorrect password for @{handle}.'))
            await page.get_by_label('Password', exact=True).fill(password)
            await press(page.get_by_role('button', name='Sign in', exact=True))
            await shows(page.get_by_role('heading', name='Home'))
        await step('Sign in: a wrong password is refused, the right one accepted', sign_in)

        async def like_and_repost():
            await press(page.get_by_role('button', name=re.compile('^Like')))
            await press(page.get_by_role('button', name=re.compile('^Unlike')))
            await press(page.get_by_role('button', name=re.compile('^Repost')))
            await press(page.get_by_role('button', name=re.compile('^Undo repost')))
            await shows(page.get_by_role('button', name=re.compile('^Repost')))
        await step('Like and repost, each undone by the same press', like_and_repost)

        async def follow_record():
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name=re.compile('^Follow this')))
            await shows(toast('^You follow this'))
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name=re.compile('^Unfollow this')))
            await shows(toast('^You no longer follow'))
        await step('Follow a record from its menu, and stop', follow_record)

        async def copy():
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name='Copy AT-URI'))
            await shows(toast('AT-URI'))
        await step('Copy an AT-URI from the menu', copy)

        async def older():
            for _ in range(8):
                more = page.get_by_role('button', name='Show older records')
                if not await more.count():
                    return
                await press(more)
            raise Exception('"Show older records" never ran out')
        await step('Read the whole timeline', older)

        async def waiting():
            label = await visible(page.get_by_role('tab', name=re.compile('^Unanswered'))).get_attribute('aria-label')
            return int(label.split(', ')[1])

        async def answer_all():
            await page.goto(BASE + '/notifications?show=unanswered', wait_until='networkidle')
            before = await waiting()
            run = int((await visible(page.get_by_role('button', name=re.compile('^Acknowledge all'))).get_attribute('aria-label')).split()[-1])
            await press(page.get_by_role('button', name=re.compile('^Acknowledge all')))
            await shows(toast(rf'^{run} acknowledged'))
            if await waiting() != before - run:
                raise Exception(f'{run} acknowledged, but the count went from {before} to {await waiting()}')
            await press(undo())
            await shows(page.get_by_role('button', name=re.compile('^Acknowledge all')))
            if await waiting() != before:
                raise Exception('Undo did not bring every answer back')
        await step('Acknowledge a run at once, then undo', answer_all)

        async def answer_one():
            await press(page.get_by_role('button', name='Acknowledge', exact=True))
            await shows(toast('^Acknowledged'))
            await press(undo())
            await shows(page.get_by_role('button', name='Acknowledge', exact=True))
        await step('Acknowledge one record, then undo', answer_one)

        async def withdraw():
            await page.goto(BASE + '/notifications', wait_until='networkidle')
            await press(page.get_by_role('button', name='Withdraw your answer'))
            await shows(toast('^Answer withdrawn'))
            await press(undo())
            await shows(page.get_by_role('button', name='Withdraw your answer'))
        await step('Withdraw an answer, then undo', withdraw)

        async def profile():
            await page.goto(BASE + f'/at/{viewer}', wait_until='networkidle')
            await press(page.get_by_role('tab', name=re.compile('^Collections')))
            await press(page.get_by_role('tab', name=re.compile('^All records')))
            await press(page.get_by_role('radio', name=re.compile('^Measurements')))
            await shows(page.get_by_role('radio', name=re.compile('^Measurements'), checked=True))
            await press(page.get_by_role('link', name=re.compile('Records, by date$')))
            await shows(page.get_by_role('radiogroup', name='Record type'))
        await step('Profile tabs, type chips and records by date', profile)

        async def edit():
            await page.goto(BASE + href(loose), wait_until='networkidle')
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name=re.compile('^Edit ')))
            await page.get_by_label('Value', exact=True).fill('7')
            await press(page.get_by_role('button', name='Review record'))
            await press(page.get_by_role('button', name='Update record'))
            await shows(toast('updated'))
            await shows(page.get_by_text('7', exact=True))
        await step('Edit a record from its menu', edit)

        async def delete_loose():
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name=re.compile('^Delete ')))
            await shows(toast('deleted'))
            await press(undo())
            await page.goto(BASE + href(loose), wait_until='networkidle')
            await shows(page.get_by_role('button', name=re.compile('^More for this')))
        await step('Delete a record no one else cites, then undo', delete_loose)

        async def delete_cited():
            await page.goto(BASE + href(claim), wait_until='networkidle')
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name=re.compile('^Delete ')))
            await press(page.get_by_role('button', name='Keep it'))
            await gone(page.get_by_role('button', name='Keep it'))
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name=re.compile('^Delete ')))
            await press(page.get_by_role('button', name=re.compile('^Delete activity claim')))
            await shows(toast('deleted'))
            await press(undo())
            await page.goto(BASE + href(claim), wait_until='networkidle')
            await shows(page.get_by_role('heading', name=claim['value']['title']))
        await step('Delete a record others cite: asked first, then undo', delete_cited)

        async def draft():
            nsid = 'org.hypercerts.context.attachment'
            await page.goto(BASE + f'/new/{nsid}', wait_until='networkidle')
            await page.get_by_label('Title', exact=True).fill('Draft check')
            await page.wait_for_timeout(700)
            await page.goto(BASE + '/', wait_until='networkidle')
            await page.goto(BASE + f'/new/{nsid}', wait_until='networkidle')
            await shows(toast('^Draft restored'))
            if await page.get_by_label('Title', exact=True).input_value() != 'Draft check':
                raise Exception('the draft did not come back')
            await press(page.get_by_role('button', name='Discard', exact=True))
            await page.wait_for_timeout(200)
            if await page.get_by_label('Title', exact=True).input_value() != '':
                raise Exception('Discard left the draft in place')
        await step('Keep a draft, restore it, discard it', draft)

        async def suggestions():
            await page.goto(BASE + '/new/org.hypercerts.context.measurement', wait_until='networkidle')
            chip = page.get_by_role('button', name=re.compile('^Use '))
            name = await visible(chip).get_attribute('aria-label')
            await press(chip)
            value = name[len('Use '):]
            if value not in [await page.get_by_label('Metric', exact=True).input_value(), await page.get_by_label('Unit', exact=True).input_value()]:
                raise Exception('pressing a value in use did not fill the property')
            await press(page.get_by_role('button', name=re.compile('^Optional properties')))
            await press(page.get_by_role('button', name=re.compile(': today$')))
            today = datetime.date.today().isoformat()
            filled = [await i.input_value() for i in await page.get_by_placeholder('YYYY-MM-DD').all()]
            if today not in filled:
                raise Exception('Today did not fill the date')
        await step('Values in use and Today fill properties', suggestions)

        async def search():
            await page.goto(BASE + '/search', wait_until='networkidle')
            box = page.get_by_label('Search accounts and records', exact=True)
            query = claim['value']['title'].split()[0]
            await visible(box).fill(query)
            await shows(page.get_by_text(re.compile(r'^\d+ results?$')))
            await page.wait_for_timeout(1700)
            await visible(box).fill('')
            await press(page.get_by_role('button', name=f'Search for {query}'))
            if await visible(box).input_value() != query:
                raise Exception('a recent search did not run again')
            await visible(box).fill('')
            await press(page.get_by_role('button', name='Clear recent searches'))
            await gone(page.get_by_role('button', name=f'Search for {query}'))
        await step('Search, remember the search, run it again, clear it', search)

        async def views():
            for route, check in [('/locations', page.get_by_role('button', name='Zoom in')), ('/measurements', page.get_by_role('heading', name='Measurements')),
                                 ('/collections', page.get_by_role('heading', name='Collections')), ('/lexicons', page.get_by_role('heading', name='Lexicons')),
                                 ('/settings', page.get_by_role('heading', name='Settings'))]:
                await page.goto(BASE + route, wait_until='networkidle')
                await shows(check)
        await step('Locations, Measurements, Collections, Lexicons and Settings open', views)

        if width >= 800:
            async def keys():
                await page.goto(BASE + '/', wait_until='networkidle')
                await page.keyboard.press('/')
                await page.wait_for_url(re.compile('/search$'))
                await page.goto(BASE + '/', wait_until='networkidle')
                await page.keyboard.press('n')
                await page.wait_for_url(re.compile('/new$'))
            await step('Keyboard: "/" searches, "n" starts a record', keys)

            async def escape():
                await page.goto(BASE + href(claim), wait_until='networkidle')
                await press(page.get_by_role('button', name=re.compile('^More for this')))
                await shows(page.get_by_role('menu'))
                await page.keyboard.press('Escape')
                await gone(page.get_by_role('menu'))
            await step('Escape closes a menu', escape)

            async def csv():
                await page.goto(BASE + '/measurements', wait_until='networkidle')
                async with page.expect_download() as d:
                    await press(page.get_by_role('button', name=re.compile('^Download .* as CSV$')))
                if not (await d.value).suggested_filename.endswith('.csv'):
                    raise Exception('the download is not a CSV file')
            await step('Download measurements as CSV', csv)

        async def discard():
            await page.goto(BASE + '/settings', wait_until='networkidle')
            await press(page.get_by_role('button', name=re.compile('^Discard')))
        await step('Discard the device changes', discard)

        await browser.close()
    return results, errors


async def main():
    failed = False
    for width in [int(w) for w in os.environ.get('WIDTHS', '390,1300').split(',')]:
        results, errors = await run(width)
        print(f'\nAt {width}px')
        for name, ok, why in results:
            failed = failed or not ok
            print(f"  {'ok  ' if ok else 'FAIL'} {name}{'' if ok else f': {why}'}")
        for e in errors:
            failed = True
            print(f'  ERROR {e[:200]}')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    asyncio.run(main())
