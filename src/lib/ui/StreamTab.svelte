<script lang="ts">
	// Every event in arrival order, newest first.
	import type { NetEvent, StationId } from '#lib/shared/types.ts';
	import type { Net } from '#lib/client/net.svelte.ts';
	import { clock, stuckAt } from '#lib/client/trace.ts';
	import { shortType } from '#lib/shared/nsid.ts';
	import { domainTerm } from '#lib/shared/story.ts';
	import { STATIONS } from '#lib/shared/terms.ts';
	import Hops from './Hops.svelte';
	import TypeTag from './TypeTag.svelte';

	let {
		net,
		selectedId,
		onselect,
		only = $bindable('all')
	}: { net: Net; selectedId?: string; onselect: (e: NetEvent) => void; only?: 'all' | 'commit' | 'identity' | 'stuck' | StationId } = $props();

	let who = $state('');
	const list = $derived.by(() => {
		const out: NetEvent[] = [];
		for (let i = net.events.length - 1; i >= 0 && out.length < 200; i--) {
			const e = net.events[i];
			if (who && e.did !== who) continue;
			if (only === 'commit' && e.kind !== 'commit') continue;
			if (only === 'identity' && e.kind === 'commit') continue;
			if (only !== 'all' && only !== 'commit' && only !== 'identity') {
				const s = stuckAt(e, net.stations, net.now);
				if (!s || (only !== 'stuck' && s.station !== only)) continue;
			}
			out.push(e);
		}
		return out;
	});
	const signers = $derived([...new Set(net.events.map((e) => e.did))].map((did) => ({ did, handle: net.world.handle(did) })).sort((a, b) => a.handle.localeCompare(b.handle)));

	function what(e: NetEvent): string {
		if (e.kind === 'identity') return 'handle or DID document changed';
		if (e.kind === 'account') return e.active === false ? `account not active` : 'account active';
		if (e.kind === 'plc') return `${e.plc?.type ?? 'operation'} logged`;
		const r = e.uri ? net.records.get(e.uri) : undefined;
		return r && e.op !== 'delete' ? domainTerm(r, net.world) : shortType(e.collection);
	}
	const kindLabel = (e: NetEvent) => (e.kind === 'commit' ? `#commit ${e.op}` : e.kind === 'plc' ? 'PLC' : `#${e.kind}`);
	const stuckOnly = $derived(only !== 'all' && only !== 'commit' && only !== 'identity');
</script>

<div class="wrap">
	<div class="filters">
		<label>
			<span class="sr">Show</span>
			<select bind:value={only}>
				<option value="all">All events</option>
				<option value="commit">Record changes (#commit)</option>
				<option value="identity">Identity and account events</option>
				<option value="stuck">Stopped before the index</option>
				{#if stuckOnly && only !== 'stuck'}<option value={only}>Not seen at {STATIONS[only as StationId].name}</option>{/if}
			</select>
		</label>
		<label>
			<span class="sr">Account</span>
			<select bind:value={who}>
				<option value="">Every account</option>
				{#each signers as s (s.did)}<option value={s.did}>{s.handle}</option>{/each}
			</select>
		</label>
		<span class="muted small count">{list.length} shown of {net.events.length} since the server started</span>
	</div>
	<ol class="list scroll">
		{#each list as e (e.id)}
			<li>
				<button class="row" class:sel={selectedId === e.id} onclick={() => onselect(e)}>
					<span class="mono time">{clock(e.at)}</span>
					<span class="kind {e.kind} {e.op ?? ''}">{kindLabel(e)}</span>
					<span class="who">{net.world.handle(e.did)}</span>
					<span class="what">
						{#if e.collection}<TypeTag nsid={e.collection} term={what(e)} compact />{:else}{what(e)}{/if}
					</span>
					<Hops event={e} stations={net.stations} now={net.now} compact />
				</button>
			</li>
		{:else}
			<li class="empty">
				{#if stuckOnly}
					No event is stopped. Everything that was published reached the index.
				{:else if net.events.length}
					No event matches these filters.
				{:else}
					No events yet. This list fills as soon as anyone signs a record. It holds what happened since the server started, not the network's history.
				{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.wrap {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 0;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		padding: 8px 12px;
		border-bottom: 1.5px solid var(--hair);
	}
	select {
		min-height: 36px;
		padding: 0 8px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		background: var(--paper);
		font-size: 14px;
		max-width: 240px;
	}
	.count {
		margin-left: auto;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		flex: 1;
		min-height: 0;
	}
	.row {
		display: grid;
		grid-template-columns: 66px 118px minmax(90px, 124px) minmax(0, 1fr) auto;
		gap: 10px;
		align-items: baseline;
		width: 100%;
		min-height: 44px;
		padding: 8px 12px;
		border: 0;
		border-bottom: 1px solid var(--hair);
		background: none;
		text-align: left;
		cursor: pointer;
	}
	.row:hover {
		background: var(--band);
	}
	.row.sel {
		background: #dfe7f8;
		box-shadow: inset 4px 0 0 var(--id);
	}
	.time {
		color: var(--muted);
	}
	.kind {
		font-family: var(--mono);
		font-size: 13px;
		font-weight: 700;
	}
	.kind.delete {
		text-decoration: line-through;
	}
	.kind.identity,
	.kind.account,
	.kind.plc {
		color: var(--id);
	}
	.who {
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.what {
		min-width: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0 8px;
		align-items: baseline;
	}
	.empty {
		padding: 28px 16px;
		color: var(--muted);
		max-width: 520px;
	}
	@container (max-width: 700px) {
		.row {
			grid-template-columns: 64px minmax(0, 1fr) auto;
		}
		.kind {
			display: none;
		}
		.what {
			grid-column: 1 / -1;
			grid-row: 2;
		}
	}
</style>
