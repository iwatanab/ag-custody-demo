<script lang="ts">
	// All the data, with nothing curated away: every repo, every collection,
	// every record, and the Lexicons they are checked against.
	import type { RecordRow } from '#lib/shared/types.ts';
	import type { Net } from '#lib/client/net.svelte.ts';
	import { api } from '#lib/client/api.ts';
	import { ROLES } from '#lib/shared/actions.ts';
	import { domainTerm, headline } from '#lib/shared/story.ts';
	import { sealsOf } from '#lib/shared/world.ts';
	import TypeTag from './TypeTag.svelte';

	let { net, selected, onopen }: { net: Net; selected?: string; onopen: (v: string) => void } = $props();

	let by = $state<'repo' | 'type' | 'lexicon'>('repo');
	let q = $state('');
	let openGroups = $state<Record<string, boolean>>({});
	let lexicons = $state<{ id: string; description: string; kind: string; key?: string; custom: boolean }[] | null>(null);

	$effect(() => {
		if (by === 'lexicon' && !lexicons) api.lexicons().then((r) => (lexicons = r.lexicons), () => (lexicons = []));
	});

	const rows = $derived([...net.records.values()].sort((a, b) => (a.rkey < b.rkey ? 1 : -1)));
	const needle = $derived(q.trim().toLowerCase());
	const hits = $derived(
		needle
			? rows.filter(
					(r) =>
						r.uri.toLowerCase().includes(needle) ||
						net.world.handle(r.did).toLowerCase().includes(needle) ||
						JSON.stringify(r.value).toLowerCase().includes(needle)
				)
			: []
	);
	const repos = $derived(
		net.accounts
			.map((a) => ({ account: a, records: rows.filter((r) => r.did === a.did) }))
			.sort((x, y) => Number(!!y.account.key) - Number(!!x.account.key) || y.records.length - x.records.length || x.account.handle.localeCompare(y.account.handle))
	);
	const types = $derived.by(() => {
		const m = new Map<string, RecordRow[]>();
		for (const r of rows) {
			const list = m.get(r.collection);
			if (list) list.push(r);
			else m.set(r.collection, [r]);
		}
		return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
	});
	const collectionsOf = (list: RecordRow[]) => {
		const m = new Map<string, RecordRow[]>();
		for (const r of list) {
			const l = m.get(r.collection);
			if (l) l.push(r);
			else m.set(r.collection, [r]);
		}
		return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
	};
	const toggle = (k: string) => (openGroups[k] = !openGroups[k]);
	const broken = (r: RecordRow) => sealsOf(r, net.world.byUri).some((s) => s.state !== 'intact');
</script>

{#snippet recordRow(r: RecordRow, showSigner: boolean)}
	<button class="rec" class:sel={selected === r.uri} onclick={() => onopen(r.uri)}>
		<span class="term">{domainTerm(r, net.world)}</span>
		<span class="head">{headline(r, net.world)}</span>
		{#if showSigner}<span class="small muted">{net.world.handle(r.did)}</span>{/if}
		<span class="marks">
			{#if broken(r)}<span class="mark stop">! seal</span>{/if}
			{#if net.indexUp && !r.indexed}
				<span class="mark warn" title="On the PDS, not in the index">! not indexed</span>
			{:else if r.indexed?.status && r.indexed.status !== 'valid'}
				<span class="mark stop" title={r.indexed.error}>! {r.indexed.status.replace('_', ' ')}</span>
			{/if}
		</span>
		<span class="mono rkey">{r.rkey}</span>
	</button>
{/snippet}

<div class="wrap">
	<div class="bar">
		<div class="seg" role="tablist" aria-label="Group records by">
			<button role="tab" aria-selected={by === 'repo'} onclick={() => (by = 'repo')}>By repo</button>
			<button role="tab" aria-selected={by === 'type'} onclick={() => (by = 'type')}>By record type</button>
			<button role="tab" aria-selected={by === 'lexicon'} onclick={() => (by = 'lexicon')}>Lexicons</button>
		</div>
		<input type="search" placeholder="Find in records: a handle, a value, a key" bind:value={q} aria-label="Find in records" />
	</div>

	<div class="body scroll">
		{#if needle}
			<p class="small muted pad">{hits.length} record{hits.length === 1 ? '' : 's'} mention “{q.trim()}”.</p>
			{#each hits.slice(0, 200) as r (r.uri)}{@render recordRow(r, true)}{/each}
		{:else if by === 'repo'}
			{#each repos as g (g.account.did)}
				{@const a = g.account}
				<section>
					<header>
						<button class="grp" aria-expanded={!!openGroups[a.did]} onclick={() => toggle(a.did)}>
							<span class="caret" aria-hidden="true">{openGroups[a.did] ? '▾' : '▸'}</span>
							<span class="gname">{a.handle}</span>
							{#if a.role}<span class="small muted">{ROLES[a.role].label}</span>{/if}
							<span class="n">{g.records.length}</span>
						</button>
						<button class="btn slim quiet" onclick={() => onopen(a.did)}>Identity</button>
					</header>
					{#if openGroups[a.did]}
						{#each collectionsOf(g.records) as [c, list] (c)}
							<div class="coll"><TypeTag nsid={c} term="" /> <b>{list.length}</b></div>
							{#each list as r (r.uri)}{@render recordRow(r, false)}{/each}
						{:else}
							<p class="small muted pad">This repo has no records.</p>
						{/each}
					{/if}
				</section>
			{:else}
				<p class="muted pad">No repos on the PDS yet. Create the demo accounts from the Storyline tab.</p>
			{/each}
		{:else if by === 'type'}
			{#each types as [c, list] (c)}
				<section>
					<header>
						<button class="grp" aria-expanded={!!openGroups[c]} onclick={() => toggle(c)}>
							<span class="caret" aria-hidden="true">{openGroups[c] ? '▾' : '▸'}</span>
							<TypeTag nsid={c} />
							<span class="n">{list.length}</span>
						</button>
						<button class="btn slim quiet" onclick={() => onopen(c)}>Lexicon</button>
					</header>
					{#if openGroups[c]}{#each list as r (r.uri)}{@render recordRow(r, true)}{/each}{/if}
				</section>
			{:else}
				<p class="muted pad">No records on the network yet.</p>
			{/each}
		{:else if lexicons}
			<p class="small muted pad">{lexicons.length} Lexicons loaded: the published Hypercerts set, plus this project's custom types.</p>
			{#each lexicons as l (l.id)}
				<button class="rec lex" class:sel={selected === l.id} onclick={() => onopen(l.id)}>
					<TypeTag nsid={l.id} />
					<span class="small muted">{l.kind}{l.key ? `, key ${l.key}` : ''}</span>
				</button>
			{/each}
		{:else}
			<p class="muted pad">Loading the Lexicons…</p>
		{/if}
	</div>
</div>

<style>
	.wrap {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 0;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 8px 12px;
		border-bottom: 1.5px solid var(--hair);
	}
	.seg {
		display: inline-flex;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		overflow: hidden;
	}
	.seg button {
		min-height: 36px;
		padding: 0 12px;
		border: 0;
		border-right: 1.5px solid var(--ink);
		background: var(--paper);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}
	.seg button:last-child {
		border-right: 0;
	}
	.seg button[aria-selected='true'] {
		background: var(--ink);
		color: var(--paper);
	}
	input {
		flex: 1 1 200px;
		min-height: 36px;
		padding: 0 10px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		background: var(--paper);
		font-size: 14px;
	}
	.body {
		flex: 1;
		min-height: 0;
	}
	.pad {
		padding: 10px 14px;
	}
	section {
		border-bottom: 1.5px solid var(--ink);
	}
	header {
		display: flex;
		align-items: center;
		background: var(--band);
	}
	.grp {
		flex: 1;
		display: flex;
		align-items: baseline;
		gap: 10px;
		min-height: 44px;
		padding: 8px 12px;
		border: 0;
		background: none;
		text-align: left;
		cursor: pointer;
		min-width: 0;
	}
	.grp:hover {
		background: #c7d1c6;
	}
	.caret {
		width: 14px;
	}
	.gname {
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.n {
		margin-left: auto;
		font-weight: 800;
	}
	.coll {
		padding: 6px 12px 4px 36px;
		background: var(--paper);
		border-top: 1px solid var(--hair);
		font-size: 14px;
	}
	.rec {
		display: grid;
		grid-template-columns: minmax(110px, 170px) minmax(0, 1fr) auto auto auto;
		gap: 10px;
		align-items: baseline;
		width: 100%;
		min-height: 40px;
		padding: 7px 12px 7px 36px;
		border: 0;
		border-top: 1px solid var(--hair);
		background: var(--paper);
		text-align: left;
		cursor: pointer;
	}
	.rec:hover {
		background: #fff;
	}
	.rec.sel {
		background: #dfe7f8;
		box-shadow: inset 4px 0 0 var(--id);
	}
	.rec.lex {
		grid-template-columns: minmax(0, 1fr) auto;
		padding-left: 14px;
	}
	.term {
		font-weight: 700;
		font-size: 14px;
	}
	.head {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.marks {
		display: inline-flex;
		gap: 4px;
	}
	.rkey {
		color: var(--muted);
	}
	@container (max-width: 640px) {
		.rec {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.rec .head {
			grid-column: 1 / -1;
			grid-row: 2;
		}
		.rkey {
			display: none;
		}
	}
</style>
