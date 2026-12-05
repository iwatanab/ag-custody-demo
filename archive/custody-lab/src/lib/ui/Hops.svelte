<script lang="ts">
	// Where one event has been seen, service by service, and how this app knows.
	import type { NetEvent, StationId, StationState } from '#lib/shared/types.ts';
	import { STATIONS } from '#lib/shared/terms.ts';
	import { hops, ms } from '#lib/client/trace.ts';

	let {
		event,
		stations,
		now,
		compact = false,
		list: asList = false
	}: { event: NetEvent; stations: Record<StationId, StationState>; now: number; compact?: boolean; list?: boolean } = $props();

	const list = $derived(hops(event, stations, now));
	const glyph = { seen: '✓', deduced: '≈', simulated: '✓', waiting: '…', stuck: '!', off: '–' } as const;
	const word = {
		seen: 'seen',
		deduced: 'deduced',
		simulated: 'simulated',
		waiting: 'not seen yet',
		stuck: 'not seen',
		off: 'not in use'
	} as const;
	const short = { plc: 'PLC', pds: 'PDS', relay: 'Relay', jetstream: 'Jetstream', tap: 'Tap', hyperindex: 'Hyperindex' } as const;
</script>

{#if asList}
	<ol class="vlist">
		{#each list as h (h.station)}
			<li class={h.state}>
				<span class="g" aria-hidden="true">{glyph[h.state]}</span>
				<span class="name">{STATIONS[h.station].name}</span>
				<span class="what">
					{#if h.state === 'stuck'}not seen. {h.detail}{:else if h.state === 'waiting'}not seen yet{:else if h.state === 'off'}{h.detail}{:else}{h.detail || word[h.state]}{#if h.state === 'simulated'}{h.detail ? ', ' : ''}simulated{/if}{/if}
				</span>
				<span class="t">{h.after !== undefined ? ms(h.after) : ''}</span>
			</li>
		{/each}
	</ol>
{:else if compact}
	<span class="row">
		{#each list as h (h.station)}
			<span class="dot {h.state}" title="{STATIONS[h.station].name}: {word[h.state]}{h.detail ? `, ${h.detail}` : ''}{h.after !== undefined ? ` ${ms(h.after)}` : ''}">
				<span class="l">{h.station === 'plc' ? 'PLC' : short[h.station][0]}</span><span class="g" aria-hidden="true">{glyph[h.state]}</span>
				<span class="sr">{STATIONS[h.station].name} {word[h.state]}</span>
			</span>
		{/each}
	</span>
{:else}
	<ol class="chips">
		{#each list as h (h.station)}
			<li class="chip {h.state}" title={h.state === 'simulated' ? 'Simulated: a local stand-in, not a real service' : (h.sighting?.note ?? (h.state === 'stuck' ? h.detail : ''))}>
				<span class="name">{short[h.station]}</span>
				<span class="g" aria-hidden="true">{glyph[h.state]}</span>
				<span class="what">
					{#if h.state === 'stuck'}not seen{:else if h.state === 'waiting'}waiting{:else if h.state === 'off'}{h.detail}{:else}{h.detail || (h.state === 'simulated' ? '' : word[h.state])}{/if}
					{#if h.after !== undefined}<span class="t">{ms(h.after)}</span>{/if}
				</span>
			</li>
		{/each}
	</ol>
{/if}

<style>
	.row {
		display: inline-flex;
		gap: 3px;
	}
	.dot {
		display: inline-flex;
		align-items: center;
		gap: 1px;
		padding: 0 4px;
		border: 1.5px solid var(--ink);
		border-radius: 4px;
		font-size: 13px;
		font-weight: 700;
		line-height: 1.4;
		background: var(--paper);
	}
	.dot .g {
		font-weight: 800;
	}
	.dot.seen {
		background: var(--clear-soft);
		color: var(--clear);
	}
	.dot.deduced {
		color: var(--clear);
		border-style: dashed;
	}
	.dot.simulated {
		border-style: dotted;
		color: var(--muted);
	}
	.dot.waiting {
		color: var(--muted);
		border-color: var(--hair);
	}
	.dot.stuck {
		background: var(--stop);
		color: #fff;
		border-color: var(--stop);
	}
	.dot.off {
		color: var(--muted);
		border-color: var(--hair);
		border-style: dashed;
	}

	.vlist {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		background: var(--paper);
	}
	.vlist li {
		display: grid;
		grid-template-columns: 20px 96px minmax(0, 1fr) auto;
		gap: 8px;
		align-items: baseline;
		padding: 7px 10px;
		border-bottom: 1px solid var(--hair);
		font-size: 14px;
	}
	.vlist li:last-child {
		border-bottom: 0;
	}
	.vlist .seen .g,
	.vlist .deduced .g,
	.vlist .simulated .g {
		color: var(--clear);
	}
	.vlist .waiting,
	.vlist .off {
		color: var(--muted);
	}
	.vlist .stuck {
		background: var(--stop-soft);
		color: var(--stop);
		font-weight: 600;
	}
	.vlist .stuck .what {
		color: var(--stop);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 14px;
		list-style: none;
		margin: 0;
		padding: 0;
		align-items: center;
	}
	.chip {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		padding: 3px 10px;
		border: 1.5px solid var(--ink);
		border-radius: 999px;
		background: var(--paper);
		font-size: 14px;
		white-space: nowrap;
	}
	.chip {
		position: relative;
	}
	.chip + .chip::before {
		content: '';
		position: absolute;
		left: -15px;
		top: 50%;
		width: 14px;
		border-top: 2px solid var(--rail);
	}
	.name {
		font-weight: 700;
	}
	.g {
		font-weight: 800;
	}
	.what {
		color: var(--muted);
	}
	.t {
		font-family: var(--mono);
		font-size: 13px;
		margin-left: 4px;
	}
	.chip.seen .g {
		color: var(--clear);
	}
	.chip.deduced {
		border-style: dashed;
	}
	.chip.simulated {
		border-style: dotted;
	}
	.chip.waiting,
	.chip.off {
		border-color: var(--hair);
		color: var(--muted);
		background: transparent;
	}
	.chip.stuck {
		background: var(--stop);
		border-color: var(--stop);
		color: #fff;
	}
	.chip.stuck .what {
		color: #fff;
	}
</style>
