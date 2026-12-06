"""Smoke test: every kind of write and its undo, done once in a browser the
way a person would, at each of four widths: a phone (touch), a tablet, a
desktop and a wide screen. A step fails if it cannot be done or does not
show its result; the run fails on any failed step and on any page error or
console error.

    python3 scripts/smoke.py                  # needs the web build served on :8081
    WIDTHS=390 python3 scripts/smoke.py       # one width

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
# Display names, as the app shows them: the profile's displayName, else the handle.
names = {d: next((r['value'].get('displayName') for r in records if r['uri'] == f'at://{d}/app.certified.actor.profile/self'), None) or v['handle']
         for d, v in demo('identities.json').items()}
conversation_name = lambda s: ', '.join(names[m] for m in s['members'] if m != viewer)
cited = {u for r in records if not r['uri'].startswith(f'at://{viewer}/') for u in re.findall(r'at://[^"\']+', json.dumps(r['value']))}
# A measurement of the viewer's that no other account cites, and one of its records that others do.
loose = next(r for r in mine if r['value']['$type'] == 'org.hypercerts.context.measurement' and r['uri'] not in cited)
claim = next(r for r in mine if r['value']['$type'] == 'org.hypercerts.claim.activity' and r['uri'] in cited)
# Work of another account's, which the viewer can follow.
theirs = next(r for t in ['org.hypercerts.collection', 'org.hypercerts.claim.activity'] for r in records
              if r['value']['$type'] == t and not r['uri'].startswith(f'at://{viewer}/'))
# The viewer's conversations (atproto spaces it is a member of), and accounts it has none with alone.
spaces = demo('spaces.json')
chats = [s for s in spaces if viewer in s['members']]
direct = next(s for s in chats if len(s['members']) == 2)
chat_href = lambda s: f"/messages/{s['authority']}/{s['key']}"
alone = [d for d in demo('identities.json') if d != viewer and not any(set(s['members']) == {viewer, d} for s in chats)]
# A record of another account's that the viewer has answered.
answered = next(r['value']['subject']['uri'] for r in mine if r['value']['$type'] == 'org.hypercerts.context.acknowledgement'
                and not r['value']['subject']['uri'].startswith(f'at://{viewer}/'))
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
            await page.goto(BASE + href(claim), wait_until='networkidle')
            await press(page.get_by_role('button', name=re.compile('^Like')))
            await press(page.get_by_role('button', name=re.compile('^Unlike')))
            await press(page.get_by_role('button', name=re.compile('^Repost')))
            await press(page.get_by_role('button', name=re.compile('^Undo repost')))
            await shows(page.get_by_role('button', name=re.compile('^Repost')))
        await step('Like and repost, each undone by the same press', like_and_repost)

        async def follow_record():
            await page.goto(BASE + href(theirs), wait_until='networkidle')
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
            await page.goto(BASE + '/timeline', wait_until='networkidle')
            for _ in range(8):
                more = page.get_by_role('button', name='Show older records')
                if not await more.count():
                    return
                await press(more)
            raise Exception('"Show older records" never ran out')
        await step('Read everything by date', older)

        async def waiting():
            # The Home tab says in words how many records wait for an answer.
            link = page.get_by_role('link', name=re.compile(r'^Home, \d+ waiting for your answer$'))
            if not await link.count():
                return 0
            return int(re.search(r'\d+', await visible(link).get_attribute('aria-label')).group())

        async def answer_all():
            await page.goto(BASE + '/', wait_until='networkidle')
            more = page.get_by_role('button', name=re.compile('waiting for your answer$'))
            if await more.count():
                await press(more)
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
            await page.goto(BASE + href({'uri': answered}), wait_until='networkidle')
            await press(page.get_by_role('button', name='Withdraw your answer'))
            await shows(toast('^Answer withdrawn'))
            await press(undo())
            await shows(page.get_by_role('button', name='Withdraw your answer'))
        await step('Withdraw an answer, then undo', withdraw)

        async def notifications():
            await page.goto(BASE + '/notifications', wait_until='networkidle')
            await shows(page.get_by_role('heading', name='Notifications'))
            await shows(page.get_by_text('New', exact=True))
            if await page.get_by_role('link', name=re.compile(r'^Notifications, \d+ new$')).count():
                raise Exception('the count of new notifications stayed on while they were open')
            await press(page.get_by_role('tab', name=re.compile('^Needs your answer')))
            await shows(page.get_by_role('button', name='Acknowledge', exact=True))
        await step('Notifications: new ones marked, the count cleared, a tab of what waits', notifications)

        async def send_message():
            await page.goto(BASE + chat_href(direct), wait_until='networkidle')
            box = page.get_by_label('Message', exact=True)
            await visible(box).fill('Smoke test message')
            await press(page.get_by_role('button', name='Send message'))
            await shows(page.get_by_text('Smoke test message', exact=True))
            if await visible(box).input_value() != '':
                raise Exception('the box kept the sent text')
            await press(page.get_by_role('button', name='More for this message').last)
            await press(page.get_by_role('menuitem', name='Delete message'))
            await shows(toast('^Message deleted'))
            await gone(page.get_by_text('Smoke test message', exact=True))
            await press(undo())
            await shows(page.get_by_text('Smoke test message', exact=True))
        await step('Send a message, delete it, then undo', send_message)

        async def share():
            await page.goto(BASE + href(claim), wait_until='networkidle')
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name='Send in a message'))
            await shows(page.get_by_role('heading', name='Send in a message'))
            await press(page.get_by_role('link', name=re.compile('^' + re.escape(conversation_name(direct)))))
            await shows(page.get_by_role('button', name='Do not share this record'))
            await visible(page.get_by_label('Message', exact=True)).fill('Shared in a smoke test')
            await press(page.get_by_role('button', name='Send message'))
            await shows(page.get_by_text('Shared in a smoke test', exact=True))
            await gone(page.get_by_role('button', name='Do not share this record'))
        await step('Share a record in a conversation from its menu', share)

        async def new_chat():
            await page.goto(BASE + '/messages/new', wait_until='networkidle')
            for d in alone[:2]:
                await press(page.get_by_role('checkbox', name=re.compile('^' + re.escape(names[d]))))
            await press(page.get_by_role('button', name=re.compile('^Chat with ')))
            await shows(page.get_by_text(re.compile('^Your first message starts the conversation')))
            await visible(page.get_by_label('Message', exact=True)).fill('A new group')
            await press(page.get_by_role('button', name='Send message'))
            await page.wait_for_url(re.compile(r'/messages/did:'))
            await shows(page.get_by_text('A new group', exact=True))
            await page.goto(BASE + '/messages', wait_until='networkidle')
            await shows(page.get_by_role('link', name=re.compile('A new group')))
        await step('Start a group conversation with two accounts', new_chat)

        async def message_from_profile():
            other = next(m for m in direct['members'] if m != viewer)
            await page.goto(BASE + f'/at/{other}', wait_until='networkidle')
            await press(page.get_by_role('button', name=f'Message {names[other]}'))
            await page.wait_for_url(re.compile(re.escape(chat_href(direct)) + '$'))
        await step('Message an account from its profile, landing in the conversation you have', message_from_profile)

        async def profile():
            await page.goto(BASE + f'/at/{viewer}', wait_until='networkidle')
            await press(page.get_by_role('tab', name=re.compile('^About')))
            await shows(page.get_by_text(re.compile('^What other accounts wrote about you')))
            await press(page.get_by_role('tab', name=re.compile('^Work')))
            await press(page.get_by_role('radio', name=re.compile('^Following')))
            await shows(page.get_by_role('radio', name=re.compile('^Following'), checked=True))
            await press(page.get_by_role('tab', name=re.compile('^All records')))
            await press(page.get_by_role('radio', name=re.compile('^Measurements')))
            await shows(page.get_by_role('radio', name=re.compile('^Measurements'), checked=True))
            await press(page.get_by_role('link', name=re.compile('Records, by date$')))
            await shows(page.get_by_role('radiogroup', name='Record type'))
        await step('Profile tabs, tie and type chips, and records by date', profile)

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
            for route, check in [('/search', page.get_by_role('heading', name='Explore')), ('/locations', page.get_by_role('button', name='Zoom in')),
                                 ('/measurements', page.get_by_role('heading', name='Measurements')), ('/notifications', page.get_by_role('heading', name='Notifications')),
                                 ('/messages', page.get_by_role('heading', name='Chat')),
                                 ('/collections', page.get_by_role('heading', name='Collections')), ('/lexicons', page.get_by_role('heading', name='Lexicons')),
                                 ('/settings', page.get_by_role('heading', name='Settings'))]:
                await page.goto(BASE + route, wait_until='networkidle')
                await shows(check)
        await step('Explore and its views, Notifications, Chat, Lexicons and Settings open', views)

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
    for width in [int(w) for w in os.environ.get('WIDTHS', '390,820,1440,1920').split(',')]:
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
