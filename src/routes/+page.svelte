<script lang="ts">
	// The network window: the live map on top, the launcher under it, and a desk
	// where apps and the observer's tabs sit side by side.
	import { onMount } from 'svelte';
	import type { NetEvent, StationId } from '#lib/shared/types.ts';
	import { Net } from '#lib/client/net.svelte.ts';
	import Dock from '#lib/ui/Dock.svelte';
	import ExplorerTab from '#lib/ui/ExplorerTab.svelte';
	import Glossary from '#lib/ui/Glossary.svelte';
	import Inspector, { selFor, type Sel } from '#lib/ui/Inspector.svelte';
	import JourneyStrip from '#lib/ui/JourneyStrip.svelte';
	import LedgerTab from '#lib/ui/LedgerTab.svelte';
	import NetworkMap from '#lib/ui/NetworkMap.svelte';
	import StorylineTab from '#lib/ui/StorylineTab.svelte';
	import StreamTab from '#lib/ui/StreamTab.svelte';
	import TasksTab from '#lib/ui/TasksTab.svelte';

	type Tab = 'storyline' | 'stream' | 'explorer' | 'ledger' | 'tasks';
	const TABS: { id: Tab; label: string }[] = [
		{ id: 'storyline', label: 'Storyline' },
		{ id: 'stream', label: 'Stream' },
		{ id: 'explorer', label: 'Explorer' },
		{ id: 'ledger', label: 'Ledger' },
		{ id: 'tasks', label: 'Who can act' }
	];

	const net = new Net();
	let sel = $state<Sel>(null);
	let tab = $state<Tab>('storyline');
	let mode = $state<'live' | 'step'>('live');
	let docked = $state<{ key: string; edit?: string; n: number }[]>([]);
	let focusId = $state<string | undefined>();
	let streamOnly = $state<'all' | 'commit' | 'identity' | 'stuck' | StationId>('all');
	let glossary = $state(false);
	let showMap = $state(true);
	let map: NetworkMap | undefined = $state();
	let held = $state(0);

	onMount(() => {
		try {
			const saved = JSON.parse(localStorage.getItem('lab') ?? '{}');
			if (TABS.some((t) => t.id === saved.tab)) tab = saved.tab;
			if (Array.isArray(saved.docked)) docked = saved.docked.filter((k: unknown) => typeof k === 'string').slice(0, 3).map((key: string, n: number) => ({ key, n }));
			if (saved.showMap === false) showMap = false;
		} catch {
			// Nothing saved, or storage is not available.
		}
		const tick = setInterval(() => (held = map?.pending() ?? 0), 300);
		const stop = net.connect();
		return () => {
			clearInterval(tick);
			stop();
		};
	});
	$effect(() => {
		const state = JSON.stringify({ tab, docked: docked.map((d) => d.key), showMap });
		try {
			localStorage.setItem('lab', state);
		} catch {
			// Remembering the layout is a convenience only.
		}
	});

	const focus = $derived.by((): NetEvent | undefined => {
		if (sel?.kind === 'event') return net.event(sel.id);
		const f = net.event(focusId);
		if (f) return f;
		for (let i = net.events.length - 1; i >= 0; i--) if (net.events[i].kind === 'commit') return net.events[i];
		return net.events.at(-1);
	});
	const selectedId = $derived(sel?.kind === 'event' ? sel.id : undefined);
	const selectedRef = $derived(sel?.kind === 'record' ? sel.uri : sel?.kind === 'lexicon' ? sel.id : undefined);

	function open(value: string) {
		const next = selFor(value);
		if (next) sel = next;
	}
	let serial = 1;
	function launch(key: string, edit?: string) {
		const narrow = window.innerWidth < 1180;
		if (narrow) {
			window.open(`/app/${key}${edit ? `?edit=${encodeURIComponent(edit)}` : ''}`, `lab-${key}`, 'width=460,height=820');
			return;
		}
		const i = docked.findIndex((d) => d.key === key);
		if (i >= 0) {
			// Already on the desk: reload it only when it is asked to open a record.
			if (edit) docked[i] = { key, edit, n: serial++ };
			return;
		}
		docked = [...docked.slice(-2), { key, edit, n: serial++ }];
	}
	function popOut(key: string) {
		window.open(`/app/${key}`, `lab-${key}`, 'width=460,height=820');
		docked = docked.filter((d) => d.key !== key);
	}
	function showStuck(id: StationId) {
		streamOnly = id;
		tab = 'stream';
	}
	const waitingCount = $derived(net.tasks.filter((t) => t.kind === 'waiting').length);
</script>

<svelte:head><title>Custody Lab: {net.network?.name ?? 'network'}</title></svelte:head>

<div class="lab" class:nomap={!showMap}>
	<header class="bar">
		<h1>Custody Lab</h1>
		<span class="net" title="The PDS this app is attached to">
			<span class="mono">{net.network?.name ?? '…'}</span>
			{#if !net.ready}
				<span class="mark idle">… connecting</span>
			{:else if net.online}
				<span class="mark ok">✓ live</span>
			{:else}
				<span class="mark stop">! reconnecting</span>
			{/if}
		</span>
		{#if net.network?.simulated}
			<span class="mark warn" title="SIMULATE_DOWNSTREAM is set. Relay, Jetstream, Tap and Hyperindex are stand-ins.">◇ simulated hops</span>
		{/if}
		{#if net.network?.readOnly}<span class="mark warn">read-only</span>{/if}
		{#if net.network && !net.network.loaded}<span class="mark idle">… reading the PDS</span>{/if}

		<span class="spacer"></span>

		<div class="seg" role="group" aria-label="Clock">
			<button aria-pressed={mode === 'live'} onclick={() => (mode = 'live')} title="Draw each hop as it is observed">Live</button>
			<button aria-pressed={mode === 'step'} onclick={() => (mode = 'step')} title="Hold each event until you release it">Step</button>
		</div>
		{#if mode === 'step'}
			<button class="btn slim primary" disabled={!held} onclick={() => map?.step()}>Next event{held ? ` (${held} held)` : ''}</button>
		{/if}
		<button class="btn slim" onclick={() => (showMap = !showMap)} aria-pressed={showMap}>{showMap ? 'Hide map' : 'Show map'}</button>
		<button class="btn slim" onclick={() => (glossary = true)}>Glossary</button>
	</header>

	{#if showMap}
		<NetworkMap
			bind:this={map}
			{net}
			{mode}
			selectedStation={sel?.kind === 'station' ? sel.id : undefined}
			selectedDid={sel?.kind === 'account' ? sel.did : undefined}
			onstation={(id) => (sel = { kind: 'station', id })}
			onaccount={(did) => (sel = { kind: 'account', did })}
			onstuck={showStuck}
			onfocus={(e) => (focusId = e.id)}
		/>
	{/if}

	<JourneyStrip {net} event={focus} label={sel?.kind === 'event' ? 'Selected' : 'Latest'} onopen={(e) => (sel = { kind: 'event', id: e.id })} />

	<Dock {net} docked={docked.map((d) => d.key)} onlaunch={(k) => launch(k)} />

	<main class="desk">
		{#each docked as d (d.key + d.n)}
			{@const a = net.byKey(d.key)}
			<section class="appwin" aria-label="{a?.handle ?? d.key} app">
				<header>
					<span class="wt">{a?.handle.split('.')[0] ?? d.key}</span>
					<button class="btn slim quiet" onclick={() => popOut(d.key)} title="Move this app to its own window">Pop out</button>
					<button class="btn slim quiet" onclick={() => (docked = docked.filter((x) => x.key !== d.key))}>Close</button>
				</header>
				<iframe title="{a?.handle ?? d.key} app" src="/app/{d.key}?docked=1{d.edit ? `&edit=${encodeURIComponent(d.edit)}` : ''}"></iframe>
			</section>
		{/each}

		<section class="observer" class:picked={!!sel}>
			<div class="tabs" role="tablist" aria-label="Network views">
				{#each TABS as t (t.id)}
					<button role="tab" aria-selected={tab === t.id} onclick={() => (tab = t.id)}>
						{t.label}
						{#if t.id === 'tasks' && waitingCount}<span class="n">{waitingCount}</span>{/if}
						{#if t.id === 'ledger' && net.view.flags.length}<span class="n flag">{net.view.flags.length}</span>{/if}
					</button>
				{/each}
			</div>
			<div class="panes">
				<div class="list">
					{#if !net.ready}
						<p class="muted pad">Connecting to the app server…</p>
					{:else if tab === 'storyline'}
						<StorylineTab {net} onopen={open} />
					{:else if tab === 'stream'}
						<StreamTab {net} {selectedId} bind:only={streamOnly} onselect={(e) => (sel = { kind: 'event', id: e.id })} />
					{:else if tab === 'explorer'}
						<ExplorerTab {net} selected={selectedRef} onopen={open} />
					{:else if tab === 'ledger'}
						<LedgerTab {net} onopen={open} />
					{:else}
						<TasksTab {net} onlaunch={(k) => launch(k)} onopen={open} />
					{/if}
				</div>
				<div class="detail">
					<Inspector {net} {sel} onopen={open} onreplay={(e) => map?.replay(e)} onlaunch={launch} onclose={sel ? () => (sel = null) : undefined} />
				</div>
			</div>
		</section>
	</main>
</div>

<Glossary bind:open={glossary} />

<style>
	.lab {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto auto auto auto minmax(0, 1fr);
		height: 100vh;
		min-height: 720px;
	}
	.lab.nomap {
		grid-template-rows: auto auto auto minmax(0, 1fr);
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		padding: 8px 16px;
		background: var(--paper);
		border-bottom: 2px solid var(--ink);
	}
	h1 {
		font-size: 22px;
		font-weight: 900;
		letter-spacing: -0.02em;
	}
	.net {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.spacer {
		flex: 1;
	}
	.seg {
		display: inline-flex;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		overflow: hidden;
	}
	.seg button {
		min-height: 36px;
		padding: 0 14px;
		border: 0;
		background: var(--paper);
		font-weight: 700;
		font-size: 14px;
		cursor: pointer;
	}
	.seg button + button {
		border-left: 1.5px solid var(--ink);
	}
	.seg button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--paper);
	}

	.desk {
		display: flex;
		min-height: 0;
		overflow-x: auto;
		background: var(--panel);
	}
	.appwin {
		flex: 0 0 404px;
		display: flex;
		flex-direction: column;
		border-right: 2px solid var(--ink);
		background: var(--paper);
		min-height: 0;
	}
	.appwin header {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 0 4px 0 12px;
		background: var(--signal);
		border-bottom: 2px solid var(--ink);
		min-height: 40px;
	}
	.wt {
		font-weight: 800;
		margin-right: auto;
	}
	iframe {
		flex: 1;
		width: 100%;
		border: 0;
		min-height: 0;
	}

	.observer {
		flex: 1 1 0;
		min-width: 520px;
		display: flex;
		flex-direction: column;
		min-height: 0;
		container-type: inline-size;
	}
	.tabs {
		display: flex;
		gap: 2px;
		padding: 6px 12px 0;
		background: var(--band);
		border-bottom: 2px solid var(--ink);
		overflow-x: auto;
	}
	.tabs button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 40px;
		padding: 0 14px;
		border: 2px solid transparent;
		border-bottom: 0;
		border-radius: 6px 6px 0 0;
		background: none;
		font-weight: 700;
		cursor: pointer;
		white-space: nowrap;
		margin-bottom: -2px;
	}
	.tabs button:hover {
		background: var(--panel);
	}
	.tabs button[aria-selected='true'] {
		background: var(--panel);
		border-color: var(--ink);
	}
	.n {
		min-width: 22px;
		padding: 0 6px;
		border-radius: 999px;
		background: var(--signal);
		font-size: 13px;
		font-weight: 800;
		text-align: center;
	}
	.n.flag {
		background: var(--stop);
		color: #fff;
	}
	.panes {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(360px, 42%);
		position: relative;
	}
	.list {
		min-width: 0;
		min-height: 0;
		container-type: inline-size;
	}
	.detail {
		min-height: 0;
		border-left: 2px solid var(--ink);
	}
	.pad {
		padding: 16px;
	}
	@container (max-width: 860px) {
		.panes {
			grid-template-columns: minmax(0, 1fr);
		}
		.detail {
			display: none;
			position: absolute;
			inset: 0;
			border-left: 0;
			z-index: 6;
		}
		.observer.picked .detail {
			display: block;
		}
	}
</style>
