"""Task walkthroughs: the things any account comes to do, run as a person
would at phone width, counting the presses each one takes (docs/CRITIQUE.md,
"Tasks"). Records are picked from the demo data by type, never by name.

    python3 scripts/tasks.py            # needs the web build served on :8081

Exits 1 if a task cannot be completed or takes more presses than its budget.
"""
import asyncio
import json
import os
import re
import sys

from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(__file__), '..')
BASE = os.environ.get('BASE', 'http://localhost:8081')
OUT = os.path.join(ROOT, 'shots/tasks')
TILE = re.compile(r'/tile/\d+/\d+/\d+')


def demo(name):
    with open(os.path.join(ROOT, 'src/demo', name)) as f:
        return json.load(f)


async def main():
    os.makedirs(OUT, exist_ok=True)
    records = demo('records.json')
    viewer = demo('pds.json')['accounts'][0]
    handle = demo('identities.json')[viewer]['handle']
    mine = [r for r in records if r['uri'].startswith(f'at://{viewer}/')]
    claim = next(r for r in mine if r['value']['$type'] == 'org.hypercerts.claim.activity')
    # The claim of the viewer's that names the most other accounts among its contributors, each asked to answer.
    named = max((r for r in mine if r['value']['$type'] == 'org.hypercerts.claim.activity'),
                key=lambda r: sum(c.get('contributorIdentity', {}).get('identity', viewer) != viewer for c in r['value'].get('contributors', [])))
    located = next(r for r in records if r['value']['$type'] == 'org.hypercerts.context.measurement' and r['value'].get('locations'))
    place = next(r for r in records if r['uri'] == located['value']['locations'][0]['uri'])
    # Conversations the viewer is a member of, and an account it has none with alone.
    spaces = demo('spaces.json')
    chats = [s for s in spaces if viewer in s['members']]
    direct = next(s for s in chats if len(s['members']) == 2)
    alone = [d for d in demo('identities.json') if d != viewer and not any(set(s['members']) == {viewer, d} for s in chats)]
    names = {d: next((r['value'].get('displayName') for r in records if r['uri'] == f'at://{d}/app.certified.actor.profile/self'), None) or v['handle']
             for d, v in demo('identities.json').items()}
    conversation_name = lambda s: ', '.join(names[m] for m in s['members'] if m != viewer)
    results = []

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
        page = await ctx.new_page()
        await page.route(TILE, lambda route: route.fulfill(status=204, body=b''))
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        presses = 0

        async def press(locator):
            nonlocal presses
            # Pressed in place, as a person who has scrolled to it would: the
            # fixed bottom bar must not count as covering it.
            await locator.first.wait_for(state='visible', timeout=8000)
            await locator.first.scroll_into_view_if_needed()
            await locator.first.evaluate('el => el.click()')
            presses += 1
            await page.wait_for_timeout(450)

        async def task(name, budget, steps, done):
            nonlocal presses
            presses = 0
            try:
                await steps()
                ok = await done()
            except Exception as e:  # a step that cannot be found is a failed task
                ok = False
                name = f'{name} ({type(e).__name__})'
            await page.screenshot(path=os.path.join(OUT, re.sub(r'[^a-z]+', '-', name.lower())[:60] + '.png'))
            results.append((name, presses, budget, ok))

        await page.goto(BASE + '/', wait_until='networkidle')

        async def sign_in():
            await press(page.get_by_role('button', name=f'Use @{handle}'))
            await page.get_by_label('Password', exact=True).fill(demo('pds.json')['passwords'][viewer])
            await press(page.get_by_role('button', name='Sign in'))
        await task('Sign in', 2, sign_in, lambda: page.get_by_role('heading', name='Home').count())

        home = lambda: page.get_by_role('link', name=re.compile(r'^Home(, \d+ waiting for your answer)?$'))
        explore = lambda: page.get_by_role('link', name='Explore', exact=True)
        profile = lambda: page.get_by_role('link', name='Profile', exact=True)
        any_claim = lambda: page.get_by_role('link', name=re.compile('^Activity claim by '))
        claim_link = lambda r: page.get_by_role('link', name=re.compile('^Activity claim by .*: ' + re.escape(r['value']['title']) + '$'))
        toast = lambda text: page.get_by_role('status').filter(has_text=re.compile(text))

        async def waiting():
            await press(home())
        await task('Find what is waiting for an answer', 1, waiting, lambda: page.get_by_role('heading', name='Needs your answer').count())

        async def answer():
            await press(home())
            await press(page.get_by_role('button', name=re.compile('^(Acknowledge|Accept)$')))
        await task('Answer a record someone wrote about yours', 2, answer, lambda: toast('^(Acknowledged|Accepted)').count())

        async def answer_all():
            await press(home())
            await press(page.get_by_role('button', name=re.compile('^Acknowledge all')))
        await task('Acknowledge every waiting record from one account', 2, answer_all, lambda: toast(r'^\d+ acknowledged').count())

        async def by_date():
            await press(home())
            await press(page.get_by_role('link', name='Everything about your records, by date'))
        await task('See everything about your records in date order', 2, by_date, lambda: page.get_by_role('radiogroup', name='Record type').count())

        async def who_wrote():
            await press(home())
            await press(any_claim())
        await task('See who has written about a piece of work', 2, who_wrote, lambda: page.get_by_role('heading', name='Who wrote about it').count())

        async def like():
            await press(home())
            await press(any_claim())
            await press(page.get_by_role('button', name=re.compile('^Like')))
        await task('Like a record', 3, like, lambda: page.get_by_role('button', name=re.compile('^Unlike')).count())

        async def by_tie():
            await press(home())
            await press(page.get_by_role('radio', name=re.compile('^Following')))
        await task('Show only the work of accounts you follow', 2, by_tie, lambda: page.get_by_role('radio', name=re.compile('^Following'), checked=True).count())

        async def contributors():
            await press(profile())
            await press(claim_link(named))
        await task('See whether each contributor has answered', 2, contributors, lambda: page.get_by_text('Not answered yet').count())

        async def about_you():
            await press(profile())
            await press(page.get_by_role('tab', name=re.compile('^About')))
        await task('See what others wrote about you, by who wrote it', 2, about_you, lambda: page.get_by_text(re.compile('^What other accounts wrote about you')).count())

        async def see_place():
            await press(explore())
            await press(page.get_by_role('link', name='Explore: Map'))
            await press(page.get_by_role('button', name=f"Show {place['value']['name']} on the map"))
        await task('See what is recorded at one location', 3, see_place, lambda: page.get_by_role('link', name=re.compile('^Location: ')).count())

        async def shade():
            await press(page.get_by_role('radio', name=located['value']['metric']))
        await task('Compare a metric across locations on the map', 1, shade, lambda: page.get_by_text(located['value']['unit']).count())

        async def metric():
            await press(explore())
            await press(page.get_by_role('link', name=re.compile('^' + re.escape(located['value']['metric']) + ':')))
        await task('See every value of one metric', 2, metric, lambda: page.get_by_role('link', name='Open the map').count())

        async def follow():
            await press(explore())
            await press(page.get_by_role('button', name=re.compile('^Unfollow')))
            await press(page.get_by_role('button', name=re.compile('^Follow ')))
        async def following_again():
            return await page.get_by_role('button', name=re.compile('^Follow ')).count() == 0
        await task('Stop following an account, and follow it again', 3, follow, following_again)

        async def find():
            await press(explore())
            await page.get_by_label('Search accounts and records', exact=True).locator('visible=true').first.fill(claim['value']['title'])
            await press(claim_link(claim))
        await task('Find a record by searching', 2, find, lambda: page.get_by_role('heading', name=claim['value']['title']).count())

        async def write_about():
            await press(profile())
            await press(any_claim())
            await press(page.get_by_role('button', name=re.compile('^Write a record about this')))
            await press(page.get_by_role('link', name='New measurement'))
            await page.get_by_label('Metric', exact=True).fill('Count')
            await page.get_by_label('Unit', exact=True).fill('units')
            await page.get_by_label('Value', exact=True).fill('3')
            await press(page.get_by_role('button', name='Review record'))
            await press(page.get_by_role('button', name='Create record'))
        await task('Write a measurement about an activity claim', 6, write_about, lambda: page.get_by_role('heading', name=re.compile('^Count')).count())

        bell = lambda: page.get_by_role('link', name=re.compile(r'^Notifications(, \d+ new)?$'))
        chat = lambda: page.get_by_role('link', name=re.compile(r'^Chat(, \d+ unread conversations?)?$'))

        async def notifications():
            await press(bell())
        await task('See every notification', 1, notifications, lambda: page.get_by_role('heading', name='Notifications').count())

        async def read_new():
            await press(chat())
            await press(page.get_by_role('link', name=re.compile(r', \d+ unread')))
        await task('Read a new message', 2, read_new, lambda: page.get_by_label('Message', exact=True).count())

        async def reply():
            await press(chat())
            await press(page.get_by_role('link', name=re.compile('^' + re.escape(conversation_name(direct)))))
            await page.get_by_label('Message', exact=True).locator('visible=true').first.fill('Thanks, see you then.')
            await press(page.get_by_role('button', name='Send message'))
        await task('Reply in a conversation', 3, reply, lambda: page.get_by_text('Thanks, see you then.', exact=True).count())

        async def share():
            await page.goto(BASE + claim['uri'].replace('at://', '/at/'), wait_until='networkidle')
            await press(page.get_by_role('button', name=re.compile('^More for this')))
            await press(page.get_by_role('menuitem', name='Send in a message'))
            await press(page.get_by_role('link', name=re.compile('^' + re.escape(conversation_name(direct)))))
            await page.get_by_label('Message', exact=True).locator('visible=true').first.fill('This one.')
            await press(page.get_by_role('button', name='Send message'))
        await task('Share the record you are reading in a conversation', 4, share, lambda: page.get_by_text('This one.', exact=True).count())

        async def start_chat():
            await press(chat())
            await press(page.get_by_role('button', name='New chat'))
            await press(page.get_by_role('checkbox', name=re.compile('^' + re.escape(names[alone[0]]))))
            await press(page.get_by_role('button', name=re.compile('^Chat with ')))
            await page.get_by_label('Message', exact=True).locator('visible=true').first.fill('Hello.')
            await press(page.get_by_role('button', name='Send message'))
        await task('Start a conversation with an account', 5, start_chat, lambda: page.get_by_text('Hello.', exact=True).count())

        async def scope_map():
            await press(profile())
            await press(any_claim())
            await press(page.get_by_role('link', name='Open the map'))
        await task('Open the map of one activity claim', 3, scope_map, lambda: page.get_by_role('button', name='Zoom in').count())

        await browser.close()

    failed = False
    print(f"{'Task':56} presses  budget")
    for name, n, budget, ok in results:
        bad = not ok or n > budget
        failed = failed or bad
        print(f"{name[:56]:56} {n:>7}  {budget:>6}  {'FAIL' if bad else 'ok'}")
    if errors:
        failed = True
        print('Page errors:', errors[:3])
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    asyncio.run(main())
