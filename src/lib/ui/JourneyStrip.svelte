<script lang="ts">
	// One event, told as a journey: who signed what, and each service it reached.
	import type { NetEvent } from '#lib/shared/types.ts';
	import type { Net } from '#lib/client/net.svelte.ts';
	import { stuckAt } from '#lib/client/trace.ts';
	import { shortType, isCustom } from '#lib/shared/nsid.ts';
	import { domainTerm } from '#lib/shared/story.ts';
	import Hops from './Hops.svelte';

	let {
		net,
		event,
		label = 'Latest',
		compact = false,
		onopen
	}: { net: Net; event: NetEvent | undefined; label?: string; compact?: boolean; onopen?: (e: NetEvent) => void } = $props();

	const stuck = $derived(event ? stuckAt(event, net.stations, net.now) : null);
	const record = $derived(event?.uri ? net.records.get(event.uri) : undefined);
	const what = $derived.by(() => {
		if (!event) return '';
		if (event.kind === 'identity') return '#identity';
		if (event.kind === 'account') return '#account';
		if (event.kind === 'plc') return 'PLC operation';
		const term = record ? domainTerm(record, net.world) : shortType(event.collection);
		return event.op === 'delete' ? `deleted ${shortType(event.collection)}` : event.op === 'update' ? `${term}, replaced` : term;
	});
</script>

<div class="strip" class:stuck={!!stuck} class:compact>
	{#if event}
		<button class="head" onclick={() => onopen?.(event)} disabled={!onopen} title="Open this event">
			<span class="lbl">{label}</span>
			<span class="who">{net.world.handle(event.did)}</span>
			<span class="what">{what}</span>
			{#if event.collection && !compact}
				<span class="mono nsid">{event.collection}{#if isCustom(event.collection)} <span class="custom">custom</span>{/if}</span>
			{/if}
		</button>
		<span class="hops"><Hops {event} stations={net.stations} now={net.now} {compact} /></span>
		{#if stuck}<p class="why">{stuck.text}</p>{/if}
	{:else}
		<span class="lbl">{label}</span>
		<span class="muted">{compact ? 'Nothing signed since the server started.' : 'Nothing has moved yet. Sign a record in an app, or publish a statement from the storyline.'}</span>
	{/if}
</div>

<style>
	.strip {
		display: flex;
		align-items: center;
		gap: 6px 14px;
		padding: 8px 16px;
		background: var(--band);
		border-block: 1.5px solid var(--ink);
		min-height: 46px;
		overflow: hidden;
	}
	.strip.stuck,
	.strip.compact {
		flex-wrap: wrap;
	}
	.hops {
		flex: 0 1 auto;
		min-width: 0;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.hops :global(.chips) {
		flex-wrap: nowrap;
	}
	.compact .hops {
		flex: 0 0 auto;
	}
	.head {
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
		border: 0;
		background: none;
		padding: 0;
		cursor: pointer;
		text-align: left;
		min-width: 120px;
		white-space: nowrap;
		flex: 1 1 0;
		overflow: hidden;
	}
	.head .nsid {
		flex: 1 1 0;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.head .lbl,
	.head .who {
		flex: none;
	}
	.head .what {
		flex: 0 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.compact .head {
		white-space: normal;
		flex: 1 1 100%;
		flex-wrap: wrap;
	}
	.head:disabled {
		cursor: default;
	}
	.lbl {
		font-size: 14px;
		font-weight: 700;
		padding: 1px 8px;
		background: var(--ink);
		color: var(--paper);
		border-radius: 3px;
	}
	.who {
		font-weight: 700;
	}
	.what {
		font-weight: 600;
	}
	.nsid {
		color: var(--muted);
	}
	.custom {
		font-family: var(--font);
		font-weight: 700;
		border: 1.5px dashed var(--ink);
		border-radius: 3px;
		padding: 0 4px;
	}
	.why {
		flex-basis: 100%;
		font-size: 14px;
		color: var(--stop);
		font-weight: 600;
	}
	.strip.stuck {
		background: var(--stop-soft);
	}
</style>
