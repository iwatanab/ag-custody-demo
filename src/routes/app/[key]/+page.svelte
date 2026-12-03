<script lang="ts">
	// One party's own app. It is signed in as one account, reads what the index
	// holds, and signs one record at a time into that account's repo.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import type { RecordRow } from '#lib/shared/types.ts';
	import { Net } from '#lib/client/net.svelte.ts';
	import { api } from '#lib/client/api.ts';
	import { ACTION_BY_ID, actionsFor, collectionsFor, ROLES } from '#lib/shared/actions.ts';
	import { parseAtUri } from '#lib/shared/nsid.ts';
	import { domainTerm, headline, say } from '#lib/shared/story.ts';
	import { waitingOn, type Offer, type Task } from '#lib/shared/tasks.ts';
	import { workSections } from '#lib/shared/work.ts';
	import { sealsOf } from '#lib/shared/world.ts';
	import ActionFlow, { type FlowRequest } from '#lib/ui/ActionFlow.svelte';
	import Id from '#lib/ui/Id.svelte';
	import Json from '#lib/ui/Json.svelte';
	import JourneyStrip from '#lib/ui/JourneyStrip.svelte';
	import TypeTag from '#lib/ui/TypeTag.svelte';

	// Actions a party can begin unprompted. The rest are answers to something, and appear as tasks.
	const STARTERS = new Set(['define-badge', 'accredit-verifier', 'publish-cell', 'seal-boundary', 'register-field', 'start-season', 'open-program', 'add-to-program', 'ship', 'record-run', 'retire']);

	const key = page.params.key ?? '';
	const docked = page.url.searchParams.has('docked');
	const net = new Net(key);

	let tab = $state('home');
	let flow = $state.raw<FlowRequest | null>(null);
	let flowN = $state(0);
	let openUri = $state<string | null>(null);

	// Compose.
	let cCollection = $state('');
	let cText = $state('');
	let cEdit = $state<RecordRow | null>(null);
	let cVerdict = $state<{ status: string; error?: string } | null>(null);
	let cProblem = $state('');

	const me = $derived(net.byKey(key));
	const cast = $derived(net.storyline?.cast.find((c) => c.key === key));
	const role = $derived(me?.role ? ROLES[me.role] : cast ? ROLES[cast.role] : undefined);
	const tabs = $derived([{ id: 'home', label: 'Home' }, ...(role?.tabs ?? []), { id: 'repo', label: 'My repo' }, { id: 'compose', label: 'Compose' }]);
	const myTasks = $derived(me ? net.tasks.filter((t) => t.did === me.did) : []);
	const waiting = $derived(myTasks.filter((t) => t.kind !== 'available'));
	const available = $derived(myTasks.filter((t) => t.kind === 'available'));
	const others = $derived(me ? waitingOn(net.tasks, me.did) : []);
	const sections = $derived(me && tab !== 'home' && tab !== 'repo' && tab !== 'compose' ? workSections(net.view, me, tab, net.tasks) : []);
	const myRecords = $derived(me ? [...net.records.values()].filter((r) => r.did === me.did).sort((a, b) => (a.rkey < b.rkey ? 1 : -1)) : []);
	const myEvent = $derived.by(() => {
		if (!me) return undefined;
		for (let i = net.events.length - 1; i >= 0; i--) if (net.events[i].did === me.did && net.events[i].kind === 'commit') return net.events[i];
		return undefined;
	});
	const opened = $derived(openUri ? net.records.get(openUri) : undefined);
	const canSign = $derived(!!me?.session && !net.network?.readOnly);
	const starters = $derived(actionsFor(me?.role).filter((x) => STARTERS.has(x.id)));

	function start(o: Offer) {
		flow = { kind: 'action', actionId: o.actionId, prefill: o.prefill };
		flowN++;
	}
	function edit(r: RecordRow) {
		cEdit = r;
		cCollection = r.collection;
		cText = JSON.stringify(r.value, null, 2);
		cVerdict = null;
		cProblem = '';
		tab = 'compose';
		openUri = null;
	}
	async function pick(collection: string) {
		cCollection = collection;
		cEdit = null;
		cVerdict = null;
		cProblem = '';
		if (!collection) return (cText = '');
		try {
			cText = JSON.stringify((await api.template(collection)).record, null, 2);
		} catch {
			cText = JSON.stringify({ $type: collection, createdAt: new Date().toISOString() }, null, 2);
		}
	}
	function parsed(): Record<string, unknown> | null {
		try {
			const v = JSON.parse(cText);
			if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('The record must be a JSON object.');
			cProblem = '';
			return v;
		} catch (e) {
			cProblem = `This is not valid JSON: ${(e as Error).message}`;
			return null;
		}
	}
	async function check() {
		const record = parsed();
		if (!record) return;
		cVerdict = await api.check(cCollection, record, cEdit?.rkey).catch((e) => ({ status: 'error', error: e.message }));
	}
	function reviewRaw() {
		const record = parsed();
		if (!record) return;
		flow = cEdit
			? { kind: 'raw', op: 'put', collection: cCollection, rkey: cEdit.rkey, record, replaces: cEdit.cid }
			: { kind: 'raw', op: 'create', collection: cCollection, record };
		flowN++;
	}

	onMount(() => {
		const stop = net.connect();
		return stop;
	});
	// Opened from the network window to edit one record.
	let wanted = page.url.searchParams.get('edit');
	$effect(() => {
		if (wanted && net.ready) {
			const r = net.records.get(wanted);
			wanted = null;
			if (r && r.did === me?.did) edit(r);
		}
	});

	const broken = (r: RecordRow) => sealsOf(r, net.world.byUri).some((s) => s.state !== 'intact');
</script>

<svelte:head><title>{role?.label ?? 'App'}: {cast?.prefix ?? key}</title></svelte:head>

{#snippet taskCard(t: Task)}
	<li class="task {t.kind}">
		<p class="tt">{t.title}</p>
		<p class="small">{t.why}</p>
		{#if t.offers.length}
			<div class="offers">
				{#each t.offers as o, i (o.actionId)}
					<button class="btn slim" class:primary={i === 0} disabled={!canSign} onclick={() => start(o)}>{ACTION_BY_ID.get(o.actionId)?.label}</button>
				{/each}
			</div>
		{:else if t.kind === 'blocked'}
			<span class="mark stop">! blocked</span>
		{/if}
	</li>
{/snippet}

<div class="app" class:docked>
	<header class="top">
		<div class="who">
			<span class="role">{role?.label ?? 'App'}</span>
			<span class="handle">{me?.handle ?? cast?.handle ?? key}</span>
		</div>
		{#if me}
			<div class="ids">
				<Id value={me.did} />
				<span class="mark idle" title="This app's server holds the sign-in. A production app would use AT Protocol OAuth.">demo session</span>
			</div>
		{/if}
		{#if role}<p class="does">{role.does}</p>{/if}
	</header>

	{#if !net.ready}
		<p class="pad muted">Connecting…</p>
	{:else if !cast}
		<div class="pad">
			<h2>No such app</h2>
			<p class="muted">“{key}” is not one of the demo accounts. Launch an app from the network window.</p>
			<p><a class="btn" href="/">Open the network window</a></p>
		</div>
	{:else if !me || !me.session}
		<div class="pad">
			<h2>This account is not open yet</h2>
			<p class="muted">
				{me ? 'The account exists, but the server has no session for it.' : `${cast.handle} has not been created on the PDS.`}
				Create the demo accounts from the Storyline tab of the network window. This app will open by itself when the account appears.
			</p>
			{#if !docked}<p><a class="btn" href="/">Open the network window</a></p>{/if}
		</div>
	{:else}
		<nav class="tabs" aria-label="Sections">
			{#each tabs as t (t.id)}
				<button aria-current={tab === t.id ? 'page' : undefined} onclick={() => ((tab = t.id), (openUri = null))}>
					{t.label}{#if t.id === 'home' && waiting.length}<span class="n">{waiting.length}</span>{/if}
				</button>
			{/each}
		</nav>

		<main class="body scroll">
			{#if net.network?.readOnly}
				<p class="notice warn">This showing is read-only. You can look at everything; nothing can be signed.</p>
			{/if}
			{#if !net.indexUp && net.stations.hyperindex?.configured}
				<p class="notice warn">The index is not reachable. Until it returns, this app reads straight from the PDS.</p>
			{:else if !net.stations.hyperindex?.configured}
				<p class="notice">No index is configured, so this app reads straight from the PDS.</p>
			{/if}

			{#if openUri}
				<section class="detail">
					<button class="btn slim quiet" onclick={() => (openUri = null)}>Back to the list</button>
					{#if opened}
						<h2>{domainTerm(opened, net.world)}</h2>
						<p><TypeTag nsid={opened.collection} term="" /></p>
						<p class="says">{say(opened, net.world)}</p>
						<p class="marks">
							{#if net.indexUp}
								{#if opened.indexed?.status === 'valid'}<span class="mark ok">✓ in the index, valid</span>
								{:else if opened.indexed}<span class="mark warn">? in the index, {opened.indexed.status?.replace('_', ' ') ?? 'not checked'}</span>
								{:else}<span class="mark warn">! not in the index yet</span>{/if}
							{/if}
							{#if broken(opened)}<span class="mark stop">! points at a changed record</span>{/if}
						</p>
						<dl>
							<dt>AT-URI</dt>
							<dd><Id value={opened.uri} full /></dd>
							<dt>CID</dt>
							<dd><Id value={opened.cid} full /></dd>
						</dl>
						<Json value={opened.value} />
						{#if opened.did === me.did}
							<div class="offers">
								<button class="btn slim" disabled={!canSign} onclick={() => edit(opened)}>Edit</button>
								<button class="btn slim" disabled={!canSign} onclick={() => ((flow = { kind: 'delete', uri: opened.uri }), flowN++)}>Delete</button>
							</div>
							<p class="small muted">Editing keeps the AT-URI and changes the CID. Anything that sealed the old version will show a broken seal.</p>
						{:else}
							<p class="small muted">This record lives in {net.world.handle(opened.did)}'s repo. Only they can change it.</p>
						{/if}
					{:else}
						<p class="muted">That record is no longer on the network.</p>
					{/if}
				</section>
			{:else if tab === 'home'}
				<section>
					<h2>Waiting for you</h2>
					{#if waiting.length}
						<ul class="tasks">{#each waiting as t (t.id)}{@render taskCard(t)}{/each}</ul>
					{:else}
						<p class="empty">Nothing is waiting for you.</p>
					{/if}
				</section>
				{#if available.length}
					<section>
						<h2>You can</h2>
						<ul class="tasks">{#each available as t (t.id)}{@render taskCard(t)}{/each}</ul>
					</section>
				{/if}
				{#if others.length}
					<section>
						<h2>You are waiting on</h2>
						<ul class="others">
							{#each others as t (t.id)}
								<li><b>{net.view.handle(t.did)}</b> {t.title.replace(/^./, (c) => c.toLowerCase())}</li>
							{/each}
						</ul>
					</section>
				{/if}
				{#if starters.length}
					<section>
						<h2>Start something new</h2>
						<div class="menu">
							{#each starters as a (a.id)}
								<button class="btn slim" disabled={!canSign} onclick={() => start({ actionId: a.id, prefill: {} })}>{a.label}</button>
							{/each}
						</div>
					</section>
				{:else if !waiting.length && !available.length}
					<p class="small muted">A {role?.label.toLowerCase()} acts when others do. When something needs you, it appears here.</p>
				{/if}
			{:else if tab === 'repo'}
				<section>
					<h2>Your repo</h2>
					<p class="small muted">
						Read from your repo on the PDS with <span class="mono">com.atproto.repo.listRecords</span>. It is yours: every record here was signed by you, and only you can change it.
					</p>
					{#if myRecords.length}
						<ul class="rows">
							{#each myRecords as r (r.uri)}
								<li>
									<button class="rowbtn" onclick={() => (openUri = r.uri)}>
										<span class="rt">{domainTerm(r, net.world)}</span>
										<span class="rh">{headline(r, net.world)}</span>
										<span class="mono small muted">{r.collection}</span>
										{#if net.indexUp && !r.indexed}<span class="mark warn">! not in the index yet</span>{/if}
										{#if broken(r)}<span class="mark stop">! broken seal</span>{/if}
									</button>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="empty">Your repo is empty. Sign something from Home.</p>
					{/if}
				</section>
			{:else if tab === 'compose'}
				<section class="compose">
					<h2>{cEdit ? 'Edit a record' : 'Compose a record'}</h2>
					{#if cEdit}
						<p class="notice warn">
							Editing <Id value={cEdit.uri} />. This replaces the record and gives it a new CID. Seals that point at the current version will show as broken.
						</p>
						<button class="btn slim quiet" onclick={() => pick('')}>Stop editing</button>
					{:else}
						<p class="small muted">Write any record this profile may sign, by hand. It is checked against its Lexicon before it is sent.</p>
						<label for="c-coll">Record type</label>
						<select id="c-coll" value={cCollection} onchange={(e) => pick(e.currentTarget.value)}>
							<option value="">Choose a record type…</option>
							{#each collectionsFor(me.role) as c (c)}<option value={c}>{c}</option>{/each}
						</select>
					{/if}
					{#if cCollection}
						<label for="c-text">Record (JSON)</label>
						<textarea id="c-text" class="mono" rows="14" spellcheck="false" bind:value={cText}></textarea>
						{#if cProblem}<p class="notice stop" role="alert">{cProblem}</p>{/if}
						{#if cVerdict}
							<p class="notice {cVerdict.status === 'valid' ? '' : 'stop'}">
								{cVerdict.status === 'valid' ? `✓ This record follows ${cCollection}.` : `Not valid: ${cVerdict.error}`}
							</p>
						{/if}
						<div class="offers">
							<button class="btn slim" onclick={check}>Check against the Lexicon</button>
							<button class="btn slim primary" disabled={!canSign} onclick={reviewRaw}>Review what you will sign</button>
						</div>
					{/if}
				</section>
			{:else}
				{#each sections as s (s.title)}
					<section>
						<h2>{s.title}</h2>
						{#if s.hint}<p class="small muted">{s.hint}</p>{/if}
						{#if s.rows.length}
							<ul class="rows">
								{#each s.rows as r (r.key)}
									<li class="card">
										{#if r.uri}
											<button class="ct lnk" onclick={() => (openUri = r.uri!)}>{r.title}</button>
										{:else}
											<span class="ct">{r.title}</span>
										{/if}
										{#each r.lines as l, i (i)}<span class="small">{l}</span>{/each}
										{#if r.marks.length}
											<span class="marks">{#each r.marks as m, i (i)}<span class="mark {m.tone}">{m.label}</span>{/each}</span>
										{/if}
										{#if r.offers.length}
											<span class="offers">
												{#each r.offers as o, i (o.actionId + i)}
													<button class="btn slim" class:primary={i === 0} disabled={!canSign} onclick={() => start(o)}>{ACTION_BY_ID.get(o.actionId)?.label}</button>
												{/each}
											</span>
										{/if}
									</li>
								{/each}
							</ul>
						{:else}
							<p class="empty">{s.empty}</p>
						{/if}
					</section>
				{/each}
				<p class="small muted src">{net.indexUp ? 'Read from the index (Hyperindex).' : 'Read from the PDS.'}</p>
			{/if}
		</main>

		<footer><JourneyStrip {net} event={myEvent} label="Your last record" compact /></footer>

		{#if flow}
			{#key flowN}
				<ActionFlow {net} {me} request={flow} onclose={() => (flow = null)} />
			{/key}
		{/if}
	{/if}
</div>

<style>
	.app {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100vh;
		max-width: 620px;
		margin: 0 auto;
		background: var(--panel);
		border-inline: 2px solid var(--ink);
	}
	.app.docked {
		max-width: none;
		border: 0;
	}
	.top {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 2px 10px;
		padding: 10px 14px;
		background: var(--ink);
		color: var(--paper);
	}
	.docked .top {
		padding: 8px 14px;
	}
	.role {
		font-size: 22px;
		font-weight: 900;
		letter-spacing: -0.01em;
		display: block;
		line-height: 1.1;
	}
	.handle {
		font-family: var(--mono);
		font-size: 13px;
		color: #cdd8d0;
	}
	.ids {
		display: grid;
		justify-items: end;
		gap: 4px;
		align-content: center;
	}
	.ids :global(.id) {
		color: #cdd8d0;
	}
	.ids :global(.id:hover) {
		color: var(--ink);
	}
	.does {
		grid-column: 1 / -1;
		font-size: 14px;
		color: #dfe7e1;
	}
	.docked .does {
		display: none;
	}
	.tabs {
		display: flex;
		background: var(--band);
		border-bottom: 2px solid var(--ink);
		overflow-x: auto;
	}
	.tabs button {
		flex: 1 0 auto;
		min-height: 44px;
		padding: 0 12px;
		border: 0;
		border-right: 1.5px solid var(--hair);
		background: none;
		font-weight: 700;
		font-size: 14px;
		cursor: pointer;
		white-space: nowrap;
	}
	.tabs button[aria-current='page'] {
		background: var(--panel);
		box-shadow: inset 0 -4px 0 var(--signal);
	}
	.n {
		margin-left: 6px;
		padding: 0 7px;
		border-radius: 999px;
		background: var(--signal);
		font-size: 13px;
		font-weight: 800;
	}
	.body {
		flex: 1;
		min-height: 0;
		padding: 12px 14px 24px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.pad {
		padding: 20px 16px;
		display: grid;
		gap: 10px;
	}
	section {
		display: grid;
		gap: 8px;
	}
	.empty {
		padding: 12px;
		border: 1.5px dashed var(--rail);
		border-radius: var(--r);
		color: var(--muted);
	}
	.tasks,
	.rows,
	.others {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.task,
	.card {
		display: grid;
		gap: 6px;
		padding: 12px;
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
	}
	.task.waiting {
		border-left: 6px solid var(--signal);
	}
	.task.blocked {
		border-left: 6px solid var(--stop);
	}
	.tt,
	.ct {
		font-weight: 700;
		font-size: 16px;
	}
	.lnk {
		border: 0;
		background: none;
		padding: 0;
		text-align: left;
		cursor: pointer;
		text-decoration: underline;
		text-decoration-color: var(--hair);
		text-underline-offset: 3px;
	}
	.offers,
	.menu,
	.marks {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.others li {
		padding: 8px 12px;
		background: var(--paper);
		border-left: 4px solid var(--rail);
		font-size: 14px;
	}
	.rowbtn {
		display: grid;
		gap: 2px;
		width: 100%;
		padding: 10px 12px;
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		text-align: left;
		cursor: pointer;
		justify-items: start;
	}
	.rowbtn:hover {
		background: #fff;
		box-shadow: 0 2px 0 var(--ink);
	}
	.rt {
		font-weight: 700;
	}
	.rh {
		overflow-wrap: anywhere;
	}
	.detail {
		justify-items: start;
	}
	.detail :global(.json) {
		width: 100%;
	}
	.says {
		font-size: 18px;
		line-height: 1.35;
	}
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 4px 12px;
		margin: 0;
	}
	dt {
		color: var(--muted);
		font-size: 14px;
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.compose label {
		font-weight: 700;
		font-size: 14px;
	}
	.compose select,
	.compose textarea {
		width: 100%;
		min-height: 44px;
		padding: 8px 10px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		background: #fff;
	}
	.compose textarea {
		line-height: 1.45;
		resize: vertical;
	}
	.src {
		text-align: right;
	}
	footer :global(.strip) {
		border-bottom: 0;
		padding: 6px 12px;
	}
</style>
