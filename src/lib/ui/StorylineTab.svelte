<script lang="ts">
	// The presenter's controls: create the demo accounts, publish the storyline
	// one statement at a time or all at once, and reset. Every statement goes
	// through the same write path the apps use.
	import type { Net } from '#lib/client/net.svelte.ts';
	import { api } from '#lib/client/api.ts';
	import { ROLES } from '#lib/shared/actions.ts';
	import Json from './Json.svelte';
	import TypeTag from './TypeTag.svelte';

	let { net, onopen }: { net: Net; onopen: (v: string) => void } = $props();

	const s = $derived(net.storyline);
	const done = $derived(s?.steps.filter((x) => x.status === 'published' || x.status === 'changed').length ?? 0);
	const next = $derived(s?.steps.find((x) => x.status === 'next'));
	const nextActor = $derived(s?.cast.find((c) => c.key === next?.actor));
	let confirmReset = $state(false);
	let showRecord = $state(false);
	let failure = $state('');

	async function run(op: 'setup' | 'next' | 'all' | 'pause' | 'reset') {
		failure = '';
		confirmReset = false;
		try {
			await api.storyline(op);
		} catch (e) {
			failure = (e as Error).message;
		}
	}
	const glyph = { published: '✓', changed: '~', next: '▶', waiting: '·' } as const;
	const word = { published: 'published', changed: 'published, edited since', next: 'next', waiting: 'not yet' } as const;
	const busy = $derived(!!s?.busy || !!s?.running);
	const canSign = $derived(!!net.network?.canSign);
</script>

<div class="story scroll">
	{#if !s}
		<p class="muted">Waiting for the server…</p>
	{:else}
		{#if net.network?.readOnly}
			<p class="notice warn">This showing is read-only. The storyline can be read but nothing can be published.</p>
		{:else if !canSign}
			<p class="notice warn">
				The server has no <span class="mono">DEMO_PASSWORD</span>, so it cannot create or open the demo accounts. Set it and restart the app.
			</p>
		{/if}
		{#if s.error || failure}<p class="notice stop">{s.error || failure}</p>{/if}

		<section class="controls">
			{#if !s.accountsReady}
				<div>
					<h3>First, the cast</h3>
					<p class="small muted">
						Eleven accounts, one per party, created on the PDS with <span class="mono">com.atproto.server.createAccount</span>. Watch the PLC directory log an operation for each.
					</p>
				</div>
				<button class="btn primary" disabled={busy || !canSign} onclick={() => run('setup')}>
					{s.busy === 'setup' ? 'Creating accounts…' : 'Create the demo accounts'}
				</button>
			{:else}
				<div>
					<h3>{done} of {s.steps.length} statements are on the network</h3>
					<progress max={s.steps.length} value={done}></progress>
				</div>
				<div class="btns">
					<button class="btn primary" disabled={busy || !next || !canSign} onclick={() => run('next')}>Publish next statement</button>
					{#if s.running}
						<button class="btn" onclick={() => run('pause')}>Pause</button>
					{:else}
						<button class="btn" disabled={busy || !next || !canSign} onclick={() => run('all')}>Publish all remaining</button>
					{/if}
					{#if confirmReset}
						<span class="confirm">
							Delete every record in the {s.cast.length} demo repos? The accounts stay.
							<button class="btn slim" onclick={() => run('reset')}>Delete the records</button>
							<button class="btn slim quiet" onclick={() => (confirmReset = false)}>Keep them</button>
						</span>
					{:else}
						<button class="btn quiet" disabled={busy || !canSign} onclick={() => (confirmReset = true)}>
							{s.busy === 'reset' ? 'Resetting…' : 'Reset demo data'}
						</button>
					{/if}
				</div>
			{/if}
		</section>

		{#if next && s.accountsReady}
			<section class="next">
				<span class="mark warn">▶ next</span>
				<p class="says">{next.title}.</p>
				<p class="small">
					Signed by <b>{nextActor?.handle.split('.')[0]}</b>{#if nextActor}{' '}({ROLES[nextActor.role].label}){/if}, as a <TypeTag nsid={next.collection} compact />
				</p>
				{#if s.preview}
					<button class="btn slim quiet" onclick={() => (showRecord = !showRecord)}>{showRecord ? 'Hide the record' : 'Show the record that will be signed'}</button>
					{#if showRecord}<Json value={s.preview.record} {onopen} />{/if}
				{/if}
			</section>
		{:else if s.accountsReady && !next}
			<p class="notice">The whole storyline is on the network. Open the Ledger, or act further in any app.</p>
		{/if}

		{#each s.parts as part, p (p)}
			{@const steps = s.steps.filter((x) => x.part === p)}
			<section class="part">
				<h3><span class="num">Part {p + 1}</span> {part.split('. ')[0]}</h3>
				{#if part.includes('. ')}<p class="small muted">{part.split('. ').slice(1).join('. ')}</p>{/if}
				<ol>
					{#each steps as st (st.key)}
						<li class={st.status}>
							<span class="g" title={word[st.status]} aria-label={word[st.status]}>{glyph[st.status]}</span>
							{#if st.uri}
								<button class="lnk" onclick={() => onopen(st.uri!)}>{st.title}</button>
							{:else}
								<span>{st.title}</span>
							{/if}
							<span class="by small muted">{s.cast.find((c) => c.key === st.actor)?.prefix}</span>
							{#if st.status === 'changed'}<span class="mark warn">~ edited since</span>{/if}
						</li>
					{/each}
				</ol>
			</section>
		{/each}
	{/if}
</div>

<style>
	.story {
		height: 100%;
		padding: 12px 16px 28px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 20px;
		align-items: center;
		justify-content: space-between;
		padding: 14px;
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
	}
	.controls > div:first-child {
		flex: 1 1 260px;
		display: grid;
		gap: 6px;
	}
	.btns {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	.confirm {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 6px 10px;
		background: var(--stop-soft);
		border-left: 4px solid var(--stop);
		font-size: 14px;
	}
	progress {
		width: 100%;
		height: 10px;
		appearance: none;
		border: 1.5px solid var(--ink);
		border-radius: 999px;
		overflow: hidden;
		background: var(--band);
	}
	progress::-webkit-progress-bar {
		background: var(--band);
	}
	progress::-webkit-progress-value {
		background: var(--clear);
	}
	progress::-moz-progress-bar {
		background: var(--clear);
	}
	.next {
		display: grid;
		gap: 6px;
		justify-items: start;
		padding: 12px 14px;
		border-left: 4px solid var(--signal);
		background: var(--paper);
	}
	.says {
		font-size: 18px;
		font-weight: 600;
		line-height: 1.3;
	}
	.part h3 {
		display: flex;
		gap: 10px;
		align-items: baseline;
	}
	.num {
		font-size: 14px;
		padding: 1px 8px;
		background: var(--ink);
		color: var(--paper);
		border-radius: 3px;
	}
	ol {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
	}
	li {
		display: grid;
		grid-template-columns: 24px minmax(0, 1fr) auto auto;
		gap: 8px;
		align-items: baseline;
		padding: 8px 12px;
		border-bottom: 1px solid var(--hair);
	}
	li:last-child {
		border-bottom: 0;
	}
	.g {
		font-weight: 800;
		text-align: center;
	}
	li.published .g,
	li.changed .g {
		color: var(--clear);
	}
	li.next {
		background: var(--signal-soft);
		font-weight: 600;
	}
	li.waiting {
		color: var(--muted);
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
	.lnk:hover {
		text-decoration-color: var(--ink);
	}
</style>
