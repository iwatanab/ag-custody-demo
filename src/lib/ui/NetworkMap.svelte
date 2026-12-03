<script lang="ts">
	// The network, drawn as the loop it is: writes go up into the signer's repo
	// on the left, events travel right through the services, reads come back
	// down from the index. Only data moves, and only when a service reported it.
	import { onMount } from 'svelte';
	import type { Account, NetEvent, StationId } from '#lib/shared/types.ts';
	import type { Net } from '#lib/client/net.svelte.ts';
	import { ago, clock, effective, stuckAt } from '#lib/client/trace.ts';
	import { ROLES } from '#lib/shared/actions.ts';
	import { shortType } from '#lib/shared/nsid.ts';
	import { STATIONS, STUCK_AFTER_MS } from '#lib/shared/terms.ts';
	import { shortHandle } from '#lib/shared/world.ts';

	type Leg = 'write' | 'relay' | 'jetstream' | 'tap' | 'hyperindex' | 'read' | 'plc';

	let {
		net,
		mode = 'live',
		selectedStation,
		selectedDid,
		onstation,
		onaccount,
		onstuck,
		onfocus
	}: {
		net: Net;
		mode?: 'live' | 'step';
		selectedStation?: StationId;
		selectedDid?: string;
		onstation?: (id: StationId) => void;
		onaccount?: (did: string) => void;
		onstuck?: (id: StationId) => void;
		onfocus?: (e: NetEvent) => void;
	} = $props();

	// ------------------------------------------------------------ geometry
	const W = 1560;
	const H = 358;
	const Y = 230; // the main line
	const YJ = 54; // the upper line
	const BOX: Record<StationId, { x: number; y: number; w: number; h: number }> = {
		plc: { x: 20, y: 8, w: 330, h: 92 },
		pds: { x: 20, y: 130, w: 704, h: 200 },
		relay: { x: 794, y: 136, w: 196, h: 188 },
		jetstream: { x: 1060, y: 8, w: 250, h: 92 },
		tap: { x: 1060, y: 136, w: 196, h: 188 },
		hyperindex: { x: 1326, y: 136, w: 214, h: 188 }
	};
	const TW = 107;
	const TH = 62;
	const JX = 1025; // where the line to Jetstream branches off
	const PX = 185; // the short line between the PDS and the PLC directory
	const RX = 1433; // where reads leave the index

	const tileXY = (i: number) => ({ x: BOX.pds.x + 11 + (i % 6) * (TW + 8), y: BOX.pds.y + 46 + Math.floor(i / 6) * (TH + 8) });

	let cw = $state(1440);
	let vh = $state(900);
	// Fit the width, but never take more than about two fifths of the window's height.
	const scale = $derived(Math.min(1.12, Math.max(0.5, cw / W), Math.max(0.6, (vh * 0.4) / (H + 26))));

	// ------------------------------------------------------------ repos
	const tiles = $derived.by(() => {
		const order = new Map((net.storyline?.cast ?? []).map((c, i) => [c.key, i]));
		const rank = (a: Account) => (a.key !== undefined ? (order.get(a.key) ?? 50) : 99);
		const all = [...net.accounts].sort((a, b) => rank(a) - rank(b) || a.handle.localeCompare(b.handle));
		const shown = all.slice(0, all.length > 12 ? 11 : 12);
		return { shown, more: all.length - shown.length };
	});
	const counts = $derived.by(() => {
		const m = new Map<string, number>();
		for (const r of net.records.values()) m.set(r.did, (m.get(r.did) ?? 0) + 1);
		return m;
	});
	const tileIndex = (did: string) => tiles.shown.findIndex((a) => a.did === did);

	// ------------------------------------------------------------ motion
	interface Packet {
		key: string;
		label: string;
		shape: 'pill' | 'diamond' | 'square';
		tone: 'go' | 'del';
		pts: [number, number][];
		dur: number;
		done: () => void;
	}
	interface Journey {
		drawn: Set<Leg>;
		flying: Set<Leg>;
		pulsed: boolean;
		slow: boolean;
		at: number;
	}
	let packets = $state.raw<Packet[]>([]);
	let batch = $state<Partial<Record<Leg, number>>>({});
	let stampOf = $state<Partial<Record<StationId, string>>>({});
	let waiting = $state.raw<string[]>([]);
	const journeys = new Map<string, Journey>();
	const inFlight: Partial<Record<Leg, number>> = {};
	const stationEl: Partial<Record<StationId, HTMLElement>> = {};
	const tileEl = new Map<string, HTMLElement>();
	let serial = 0;
	let reduced = false;

	const LEG_STATION: Record<Leg, StationId | null> = {
		write: 'pds',
		relay: 'relay',
		jetstream: 'jetstream',
		tap: 'tap',
		hyperindex: 'hyperindex',
		read: null,
		plc: 'plc'
	};

	/** Remember a station's element, so it can flash when something arrives. */
	const hold = (id: StationId) => (el: HTMLElement) => {
		stationEl[id] = el;
		return () => delete stationEl[id];
	};

	function path(leg: Leg, e: NetEvent): [number, number][] {
		const b = BOX;
		switch (leg) {
			case 'write': {
				const i = tileIndex(e.did);
				const x = i >= 0 ? tileXY(i).x + TW / 2 : b.pds.x + b.pds.w / 2;
				return [
					[x, H + 16],
					[x, b.pds.y + b.pds.h - 4]
				];
			}
			case 'relay':
				return [
					[b.pds.x + b.pds.w, Y],
					[b.relay.x, Y]
				];
			case 'jetstream':
				return [
					[b.relay.x + b.relay.w, Y],
					[JX, Y],
					[JX, YJ],
					[b.jetstream.x, YJ]
				];
			case 'tap':
				return [
					[b.relay.x + b.relay.w, Y],
					[b.tap.x, Y]
				];
			case 'hyperindex':
				return [
					[b.tap.x + b.tap.w, Y],
					[b.hyperindex.x, Y]
				];
			case 'read':
				return [
					[RX, b.hyperindex.y + b.hyperindex.h],
					[RX, H + 16]
				];
			case 'plc':
				return [
					[PX, b.pds.y],
					[PX, b.plc.y + b.plc.h]
				];
		}
	}

	function labelOf(e: NetEvent): { label: string; shape: Packet['shape']; tone: Packet['tone'] } {
		if (e.kind === 'identity') return { label: '#identity', shape: 'diamond', tone: 'go' };
		if (e.kind === 'account') return { label: '#account', shape: 'square', tone: 'go' };
		if (e.kind === 'plc') return { label: 'operation', shape: 'diamond', tone: 'go' };
		const t = shortType(e.collection);
		return e.op === 'delete' ? { label: `delete ${t}`, shape: 'pill', tone: 'del' } : { label: t, shape: 'pill', tone: 'go' };
	}

	function flash(el: HTMLElement | undefined) {
		if (!el || reduced) {
			el?.animate([{ outline: '4px solid #f2a900' }, { outline: '4px solid transparent' }], { duration: 900 });
			return;
		}
		el.animate(
			[
				{ boxShadow: '0 0 0 0 #f2a900', background: '#fbe3a3' },
				{ boxShadow: '0 0 0 7px rgba(242,169,0,0)', background: '' }
			],
			{ duration: 700, easing: 'ease-out' }
		);
	}

	function fly(e: NetEvent, leg: Leg, j: Journey) {
		const dur = reduced ? 1 : j.slow ? 1150 : 620;
		j.flying.add(leg);
		const finish = () => {
			inFlight[leg] = Math.max(0, (inFlight[leg] ?? 1) - 1);
			if (!inFlight[leg] && batch[leg]) batch[leg] = 0;
			j.flying.delete(leg);
			j.drawn.add(leg);
			const st = LEG_STATION[leg];
			if (st) {
				if (leg === 'write') flash(tileEl.get(e.did));
				else {
					flash(stationEl[st]);
					stampOf[st] = e.id;
				}
			}
			advance(e.id);
		};
		// A burst is counted, not piled up.
		if ((inFlight[leg] ?? 0) >= 4 && !j.slow) {
			inFlight[leg] = (inFlight[leg] ?? 0) + 1;
			batch[leg] = (batch[leg] ?? 0) + 1;
			setTimeout(finish, dur);
			return;
		}
		inFlight[leg] = (inFlight[leg] ?? 0) + 1;
		const key = `${e.id}:${leg}:${serial++}`;
		const look = leg === 'read' ? { label: 'view', shape: 'pill' as const, tone: 'go' as const } : labelOf(e);
		const p: Packet = {
			key,
			...look,
			pts: path(leg, e),
			dur,
			done: () => {
				packets = packets.filter((x) => x.key !== key);
				finish();
			}
		};
		packets = [...packets, p];
	}

	/** Draw whatever this event's journey allows next. Each hop waits for the one before it. */
	function advance(id: string) {
		const e = net.event(id);
		const j = journeys.get(id);
		if (!e || !j) return;
		const can = (leg: Leg) => !j.drawn.has(leg) && !j.flying.has(leg);
		if (e.kind === 'plc') {
			if (can('plc')) fly(e, 'plc', j);
			return;
		}
		if (e.origin && can('write') && !j.pulsed) {
			fly(e, 'write', j);
			return;
		}
		if (j.flying.has('write')) return;
		const s = effective(e);
		if (!j.pulsed && s.pds) {
			j.pulsed = true;
			if (!j.drawn.has('write')) flash(tileEl.get(e.did));
		}
		if (s.relay && can('relay')) fly(e, 'relay', j);
		if (!j.drawn.has('relay')) return;
		if (s.jetstream && can('jetstream')) fly(e, 'jetstream', j);
		if (s.tap && can('tap')) fly(e, 'tap', j);
		if (j.drawn.has('tap') && s.hyperindex && can('hyperindex')) fly(e, 'hyperindex', j);
		if (j.drawn.has('hyperindex') && can('read')) fly(e, 'read', j);
	}

	function track(id: string, slow = false) {
		journeys.set(id, { drawn: new Set(), flying: new Set(), pulsed: false, slow, at: Date.now() });
		const e = net.event(id);
		if (e) onfocus?.(e);
		advance(id);
	}

	/** Play one event's journey again, slowly, from what was observed. */
	export function replay(e: NetEvent) {
		track(e.id, true);
	}

	/** In step mode: release the oldest waiting event. */
	export function step() {
		const [id, ...rest] = waiting;
		waiting = rest;
		if (id) track(id, true);
	}
	export function pending(): number {
		return waiting.length;
	}

	$effect(() => {
		// Leaving step mode releases everything that was held.
		if (mode === 'live' && waiting.length) {
			const ids = waiting;
			waiting = [];
			ids.forEach((id, i) => setTimeout(() => track(id), i * 180));
		}
	});

	onMount(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const off = net.on((s) => {
			if (s.kind === 'event') {
				if (mode === 'step') waiting = [...waiting, s.event.id];
				// A short pause lets the first reports about the event arrive together.
				else setTimeout(() => track(s.event.id), 120);
			} else if (s.kind === 'sighting' || s.kind === 'origin') {
				if (journeys.has(s.event.id)) advance(s.event.id);
			}
		});
		const sweep = setInterval(() => {
			const cut = Date.now() - 120000;
			for (const [id, j] of journeys) if (j.at < cut && !j.flying.size) journeys.delete(id);
		}, 30000);
		return () => {
			off();
			clearInterval(sweep);
		};
	});

	function travel(node: HTMLElement, p: Packet) {
		let total = 0;
		const lens = [0];
		for (let i = 1; i < p.pts.length; i++) {
			total += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]);
			lens.push(total);
		}
		const at = (t: number): [number, number] => {
			const d = t * total;
			let i = 1;
			while (i < lens.length - 1 && lens[i] < d) i++;
			const span = lens[i] - lens[i - 1] || 1;
			const k = Math.min(1, Math.max(0, (d - lens[i - 1]) / span));
			return [p.pts[i - 1][0] + (p.pts[i][0] - p.pts[i - 1][0]) * k, p.pts[i - 1][1] + (p.pts[i][1] - p.pts[i - 1][1]) * k];
		};
		const tr = ([x, y]: [number, number]) => `translate(${x}px, ${y}px) translate(-50%, -50%)`;
		// Corners keep the packet on the rail; the fades keep it off the station text.
		const stops = [...new Set([0, 0.22, ...lens.slice(1, -1).map((l) => (total ? l / total : 0)), 0.78, 1])].sort((a, b) => a - b);
		const frames = stops.map((t) => ({ transform: tr(at(t)), opacity: t === 0 || t === 1 ? 0 : 1, offset: t }));
		const anim = node.animate(frames, { duration: p.dur, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
		anim.onfinish = p.done;
		return { destroy: () => anim.cancel() };
	}

	// ------------------------------------------------------------ what each station says
	const fact = (id: StationId, key: string) => net.stations[id]?.facts.find((f) => f.key === key);
	const KEY_FACTS: Record<StationId, string[]> = {
		plc: ['dids', 'operations'],
		pds: ['repos', 'records', 'seq'],
		relay: ['seq', 'hosts'],
		jetstream: ['heard'],
		tap: ['cursor', 'outbox'],
		hyperindex: ['records', 'lexicons']
	};
	const ENV: Record<StationId, string> = {
		plc: 'PLC_URL',
		pds: 'PDS_URL',
		relay: 'RELAY_URL',
		jetstream: 'JETSTREAM_URL',
		tap: 'TAP_URL',
		hyperindex: 'HYPERINDEX_URL'
	};

	function stamp(id: StationId): string {
		const e = net.event(stampOf[id]);
		if (!e) return '';
		const s = effective(e)[id];
		const what = e.kind === 'commit' ? shortType(e.collection) : e.kind === 'plc' ? (e.plc?.type ?? 'operation') : `#${e.kind}`;
		if (id === 'relay') return `${s?.seq !== undefined ? `seq ${s.seq}` : 'passed on'}  ${what}`;
		if (id === 'tap') return `${s?.seq !== undefined ? `cursor ≥ ${s.seq}` : 'cursor passed'}  ${what}`;
		if (id === 'hyperindex') return `${s?.status ? s.status.replace('_', ' ') : 'indexed'}  ${what}`;
		return what;
	}

	const stuck = $derived.by(() => {
		const m: Partial<Record<StationId, number>> = {};
		for (const e of net.events.slice(-250)) {
			const s = stuckAt(e, net.stations, net.now);
			if (s) m[s.station] = (m[s.station] ?? 0) + 1;
		}
		return m;
	});
	const unindexed = $derived(
		net.indexUp ? [...net.records.values()].filter((r) => !r.indexed && r.seenAt < net.now - STUCK_AFTER_MS).length : 0
	);
	// Parked just below the line, before the station the events did not reach.
	const STUCK_AT: Partial<Record<StationId, string>> = {
		relay: `left:${BOX.pds.x + BOX.pds.w + 6}px;top:${BOX.relay.y + BOX.relay.h + 8}px`,
		tap: `left:${BOX.relay.x + BOX.relay.w + 6}px;top:${BOX.tap.y + BOX.tap.h + 8}px`,
		hyperindex: `right:${W - RX + 12}px;top:${BOX.hyperindex.y + BOX.hyperindex.h + 8}px`
	};
	const MID: Record<Leg, [number, number]> = {
		write: [BOX.pds.x + BOX.pds.w / 2, H - 10],
		relay: [(BOX.pds.x + BOX.pds.w + BOX.relay.x) / 2, Y + 26],
		jetstream: [JX, (Y + YJ) / 2],
		tap: [(BOX.relay.x + BOX.relay.w + BOX.tap.x) / 2, Y + 26],
		hyperindex: [(BOX.tap.x + BOX.tap.w + BOX.hyperindex.x) / 2, Y + 26],
		read: [RX + 34, H - 10],
		plc: [PX + 30, 115]
	};
	const place = (b: { x: number; y: number; w: number; h: number }) => `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
	const STATION_IDS: StationId[] = ['plc', 'jetstream', 'relay', 'tap', 'hyperindex'];
</script>

{#snippet icon(id: StationId)}
	<svg class="pic" viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
		{#if id === 'plc'}
			<rect x="5" y="4" width="18" height="20" rx="2" />
			<path d="M9 10h10M9 14h10M9 18h6" />
		{:else if id === 'pds'}
			<rect x="3" y="6" width="9" height="7" rx="1.5" />
			<rect x="16" y="6" width="9" height="7" rx="1.5" />
			<rect x="3" y="16" width="9" height="7" rx="1.5" />
			<rect x="16" y="16" width="9" height="7" rx="1.5" />
		{:else if id === 'relay'}
			<path d="M3 6h6l6 8h10M3 14h22M3 22h6l6-8" />
		{:else if id === 'jetstream'}
			<path d="M11 4c-4 0-4 3-4 5s0 5-3 5c3 0 3 3 3 5s0 5 4 5M17 4c4 0 4 3 4 5s0 5 3 5c-3 0-3 3-3 5s0 5-4 5" />
		{:else if id === 'tap'}
			<path d="M4 5h20l-7 9v9l-6-3v-6z" />
		{:else}
			<rect x="4" y="4" width="14" height="14" rx="2" />
			<path d="M4 9h14M9 4v14M17 17l7 7" />
			<circle cx="17" cy="17" r="5" class="lens" />
		{/if}
	</svg>
{/snippet}

{#snippet lamp(id: StationId)}
	{@const st = net.stations[id]}
	<span
		class="lamp"
		class:on={st?.reachable === true && !st.simulated}
		class:simlamp={st?.simulated}
		class:off={st?.configured && st.reachable === false}
		class:none={!st?.configured}
		title={st?.simulated ? 'Simulated: no real service is running' : !st?.configured ? 'Not configured' : st.reachable === true ? `Reachable since ${st.since ? clock(st.since) : ''}` : st.reachable === false ? 'Not reachable' : 'Checking'}
	></span>
{/snippet}

<svelte:window bind:innerHeight={vh} />

<div class="map" bind:clientWidth={cw} style="height:{(H + 26) * scale}px">
	<div class="stage" style="width:{W}px;height:{H + 26}px;transform:scale({scale});margin-left:{Math.max(0, (cw - W * scale) / 2)}px">
		<svg class="rails" viewBox="0 0 {W} {H + 26}" width={W} height={H + 26} aria-hidden="true">
			<path d="M{BOX.pds.x + BOX.pds.w} {Y}H{BOX.relay.x}" />
			<path d="M{BOX.relay.x + BOX.relay.w} {Y}H{BOX.tap.x}" />
			<path d="M{JX} {Y}V{YJ}H{BOX.jetstream.x}" />
			<path d="M{BOX.tap.x + BOX.tap.w} {Y}H{BOX.hyperindex.x}" />
			<path d="M{PX} {BOX.pds.y}V{BOX.plc.y + BOX.plc.h}" />
			<path d="M{BOX.jetstream.x + BOX.jetstream.w} {YJ}H{W - 24}" class="stub" />
			<path d="M{RX} {BOX.hyperindex.y + BOX.hyperindex.h}V{H + 22}" />
			<path d="M{BOX.pds.x + 12} {H + 12}H{BOX.pds.x + BOX.pds.w - 12}" class="stub" />
			<circle cx={JX} cy={Y} r="5" class="node" />
			<!-- Arrowheads show direction of travel. -->
			<path d="M{BOX.relay.x - 12} {Y - 6}l10 6-10 6z" class="head" />
			<path d="M{BOX.tap.x - 12} {Y - 6}l10 6-10 6z" class="head" />
			<path d="M{BOX.hyperindex.x - 12} {Y - 6}l10 6-10 6z" class="head" />
			<path d="M{BOX.jetstream.x - 12} {YJ - 6}l10 6-10 6z" class="head" />
			<path d="M{PX - 6} {BOX.plc.y + BOX.plc.h + 12}l6-10 6 10z" class="head" />
			<path d="M{RX - 6} {H + 12}l6 10 6-10z" class="head" />
		</svg>

		<span class="cap mono" style="left:{BOX.pds.x + BOX.pds.w + 8}px;top:{Y - 30}px">firehose</span>
		<span class="cap mono" style="left:{BOX.relay.x + BOX.relay.w + 8}px;top:{Y + 12}px">firehose</span>
		<span class="cap mono" style="left:{BOX.tap.x + BOX.tap.w + 8}px;top:{Y - 30}px">/channel</span>
		<span class="cap mono" style="left:{PX + 14}px;top:{BOX.plc.y + BOX.plc.h + 4}px">did:plc operations</span>
		<span class="cap mono" style="left:{BOX.jetstream.x + BOX.jetstream.w + 12}px;top:{YJ - 26}px">JSON, for light clients</span>
		<span class="cap mono" style="left:{RX + 14}px;top:{BOX.hyperindex.y + BOX.hyperindex.h + 8}px">GraphQL</span>
		<span class="cap" style="left:{RX - 196}px;top:{H}px;width:180px;text-align:right">apps read from the index</span>
		<span class="cap" style="left:{BOX.pds.x + BOX.pds.w + 10}px;top:{H}px">apps write into their own repo <span class="mono">createRecord</span></span>

		<!-- The PDS, with one tile per repo. -->
		<section class="station pds" class:sel={selectedStation === 'pds'} class:down={net.stations.pds?.reachable === false} style={place(BOX.pds)} {@attach hold('pds')}>
			<button class="head" onclick={() => onstation?.('pds')} title="Open the PDS">
				{@render icon('pds')}
				<span class="name">PDS</span>
				<span class="line">{STATIONS.pds.line}</span>
				<span class="facts">
					{#each KEY_FACTS.pds as k (k)}
						{@const f = fact('pds', k)}
						{#if f}<span class="fact" title="From {f.source}, {ago(f.at, net.now)}"><b>{f.value}</b> {f.label}</span>{/if}
					{/each}
				</span>
				{@render lamp('pds')}
			</button>
			{#if net.stations.pds?.reachable === false}
				<p class="downnote">Not reachable since {clock(net.stations.pds.since ?? net.now)}. Nothing can be read or signed.</p>
			{:else if !tiles.shown.length}
				<p class="empty">No repos yet. Create the demo accounts from the Storyline tab below.</p>
			{/if}
			{#each tiles.shown as a, i (a.did)}
				{@const p = tileXY(i)}
				<button
					class="tile"
					class:sel={selectedDid === a.did}
					class:other={!a.key}
					style="left:{p.x - BOX.pds.x}px;top:{p.y - BOX.pds.y}px;width:{TW}px;height:{TH}px"
					onclick={() => onaccount?.(a.did)}
					title="{a.handle}{a.role ? `, ${ROLES[a.role].label}` : ''}: {counts.get(a.did) ?? 0} records{a.key && net.presence[a.key] ? ', app open' : ''}"
					{@attach (el) => {
						tileEl.set(a.did, el);
						return () => tileEl.delete(a.did);
					}}
				>
					<span class="tname">{shortHandle(a.handle)}</span>
					<span class="tmeta">
						<span class="mono">{a.rev ? `…${a.rev.slice(-4)}` : 'no rev'}</span>
						<span class="tcount">{counts.get(a.did) ?? 0}</span>
					</span>
					{#if a.key && net.presence[a.key]}<span class="open" aria-label="app open"></span>{/if}
				</button>
			{/each}
			{#if tiles.more > 0}
				{@const p = tileXY(11)}
				<span class="tile more" style="left:{p.x - BOX.pds.x}px;top:{p.y - BOX.pds.y}px;width:{TW}px;height:{TH}px">+{tiles.more} more</span>
			{/if}
		</section>

		{#each STATION_IDS as id (id)}
			{@const st = net.stations[id]}
			{@const small = id === 'plc' || id === 'jetstream'}
			<button
				class="station {id}"
				class:small
				class:sel={selectedStation === id}
				class:sim={st?.simulated}
				class:down={st?.configured && st.reachable === false}
				class:unset={!st?.configured}
				style={place(BOX[id])}
				onclick={() => onstation?.(id)}
				title="Open {STATIONS[id].name}"
				{@attach hold(id)}
			>
				<span class="top">
					{@render icon(id)}
					<span class="name">{STATIONS[id].name}</span>
					{#if st?.simulated && small}<span class="simtag">simulated</span>{/if}
					{@render lamp(id)}
				</span>
				{#if st?.simulated && !small}<span class="simtag">simulated stand-in</span>{/if}
				{#if !st?.configured}
					<span class="line">Not configured. Set <span class="mono">{ENV[id]}</span>.</span>
				{:else if st.reachable === false}
					<span class="line stop">Not reachable since {clock(st.since ?? net.now)}.</span>
				{:else}
					<span class="line">{STATIONS[id].line}</span>
				{/if}
				{#if st?.configured}
					<span class="facts" class:stale={st.reachable === false}>
						{#if st.reachable === false && st.facts.length}<span class="fact lastknown">last known:</span>{/if}
						{#each KEY_FACTS[id] as k (k)}
							{@const f = fact(id, k)}
							{#if f}<span class="fact" title="From {f.source}, {ago(f.at, net.now)}"><b>{f.value}</b> {f.label}</span>{/if}
						{/each}
						{#if id === 'hyperindex' && unindexed > 0}
							<span class="fact warn" title="Compared with the PDS"><b>{unindexed}</b> on the PDS, not here</span>
						{/if}
					</span>
				{/if}
				{#if !small && stampOf[id]}<span class="stamp mono">{stamp(id)}</span>{/if}
			</button>
		{/each}

		{#each Object.entries(stuck) as [id, n] (id)}
			{@const at = STUCK_AT[id as StationId]}
			{#if at && n}
				<button class="parked" style={at} onclick={() => onstuck?.(id as StationId)} title="Show the events that stopped here">
					<span aria-hidden="true">!</span>
					{n} not seen at {STATIONS[id as StationId].name}
				</button>
			{/if}
		{/each}

		{#each Object.entries(batch) as [leg, n] (leg)}
			{#if n}
				<span class="batch" style="left:{MID[leg as Leg][0]}px;top:{MID[leg as Leg][1]}px">+{n} more</span>
			{/if}
		{/each}

		{#each packets as p (p.key)}
			<span class="packet {p.shape} {p.tone}" use:travel={p}><span>{p.label}</span></span>
		{/each}
	</div>
</div>

<style>
	.map {
		position: relative;
		min-width: 0;
		overflow: hidden;
		background:
			linear-gradient(var(--hair) 1px, transparent 1px) 0 0 / 100% 28px,
			var(--panel);
		background-blend-mode: soft-light;
	}
	.stage {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: top left;
	}
	.rails {
		position: absolute;
		inset: 0;
		fill: none;
		stroke: var(--rail);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.rails .stub {
		stroke-dasharray: 2 8;
	}
	.rails .node,
	.rails .head {
		fill: var(--rail);
		stroke: none;
	}
	.cap {
		position: absolute;
		font-size: 14px;
		color: var(--muted);
		white-space: nowrap;
	}
	.cap.mono,
	.cap .mono {
		font-size: 13px;
	}

	.station {
		position: absolute;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 10px 12px;
		border: 2px solid var(--ink);
		border-radius: var(--r);
		background: var(--paper);
		text-align: left;
		cursor: pointer;
		overflow: hidden;
	}
	button.station:hover {
		box-shadow: 0 3px 0 var(--ink);
	}
	.station.sel {
		box-shadow: 0 0 0 3px var(--id);
	}
	.station.sim {
		border-style: dashed;
		background: repeating-linear-gradient(135deg, var(--paper) 0 10px, #f0f3ee 10px 20px);
	}
	.station.unset {
		border: 2px dashed var(--hair);
		background: transparent;
		color: var(--muted);
	}
	.station.down {
		border-color: var(--stop);
		background: var(--stop-soft);
	}
	.station.pds {
		padding: 0;
		cursor: default;
		overflow: visible;
	}
	.pds .head {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		height: 44px;
		padding: 0 12px;
		border: 0;
		border-bottom: 2px solid var(--ink);
		background: none;
		cursor: pointer;
		text-align: left;
		border-radius: 4px 4px 0 0;
	}
	.pds .head:hover {
		background: #fff;
	}
	.pds .head:hover .name {
		box-shadow: none;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
	}
	.pic {
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.pic .lens {
		fill: var(--paper);
	}
	.name {
		font-size: 19px;
		font-weight: 800;
		letter-spacing: -0.01em;
	}
	.line {
		font-size: 14px;
		line-height: 1.25;
		color: var(--muted);
	}
	.pds .line {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.line.stop {
		color: var(--stop);
		font-weight: 700;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 14px;
		margin-top: auto;
	}
	.pds .facts {
		margin: 0;
		flex-wrap: nowrap;
	}
	.fact {
		font-size: 14px;
		color: var(--muted);
		white-space: nowrap;
	}
	.fact b {
		font-size: 19px;
		font-weight: 800;
		color: var(--ink);
		margin-right: 2px;
	}
	.fact.warn,
	.fact.warn b {
		color: var(--stop);
	}
	.facts.stale .fact,
	.facts.stale .fact b {
		color: var(--muted);
		font-weight: 400;
	}
	.fact.lastknown {
		flex-basis: 100%;
		font-style: italic;
	}
	.small .facts {
		margin-top: 0;
	}
	.small .fact b {
		font-size: 16px;
	}
	.stamp {
		white-space: pre;
		overflow: hidden;
		text-overflow: ellipsis;
		padding-top: 4px;
		border-top: 1.5px solid var(--hair);
		color: var(--ink);
	}
	.simtag {
		align-self: flex-start;
		font-size: 13px;
		font-weight: 700;
		padding: 0 6px;
		border: 1.5px dotted var(--ink);
		border-radius: 3px;
		background: var(--paper);
	}
	.lamp {
		flex: none;
		margin-left: auto;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		border: 2px solid var(--ink);
		background: var(--paper);
	}
	.lamp.on {
		background: var(--clear);
		box-shadow: inset 0 0 0 2px var(--paper);
	}
	.lamp.off {
		border-color: var(--stop);
		background:
			linear-gradient(45deg, transparent 43%, var(--stop) 43% 57%, transparent 57%),
			var(--paper);
	}
	.lamp.none {
		border-style: dashed;
		border-color: var(--hair);
	}
	.lamp.simlamp {
		border-style: dotted;
		background: var(--signal-soft);
	}

	.empty,
	.downnote {
		position: absolute;
		left: 16px;
		top: 62px;
		font-size: 16px;
		color: var(--muted);
		max-width: 520px;
	}
	.downnote {
		color: var(--stop);
		font-weight: 700;
	}
	.tile {
		position: absolute;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 3px;
		padding: 4px 8px;
		border: 1.5px solid var(--ink);
		border-radius: 5px;
		background: #fff;
		text-align: left;
		cursor: pointer;
	}
	.tile:hover {
		box-shadow: 0 2px 0 var(--ink);
	}
	.tile.sel {
		box-shadow: 0 0 0 3px var(--id);
	}
	.tile.other {
		background: var(--paper);
		border-style: dashed;
	}
	.tile.more {
		align-items: center;
		border-style: dashed;
		color: var(--muted);
		cursor: default;
		font-size: 14px;
	}
	.tname {
		font-size: 14px;
		font-weight: 700;
		line-height: 1.1;
		max-height: 2.2em;
		overflow: hidden;
	}
	.tmeta {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		color: var(--muted);
	}
	.tcount {
		font-size: 14px;
		font-weight: 800;
		color: var(--ink);
	}
	/* A small window glyph: an app is open for this account. */
	.open {
		position: absolute;
		top: -6px;
		right: -6px;
		width: 16px;
		height: 13px;
		border: 2px solid var(--ink);
		border-top-width: 5px;
		border-radius: 3px;
		background: var(--signal);
	}

	.parked {
		position: absolute;
		display: inline-flex;
		gap: 6px;
		align-items: center;
		padding: 3px 10px;
		border: 2px solid var(--stop);
		border-radius: 5px;
		background: var(--stop);
		color: #fff;
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
		white-space: nowrap;
		z-index: 3;
	}
	.batch {
		position: absolute;
		transform: translate(-50%, -50%);
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--signal);
		font-size: 14px;
		font-weight: 700;
		white-space: nowrap;
		z-index: 4;
	}

	.packet {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 5;
		display: grid;
		place-items: center;
		height: 24px;
		padding: 0 10px;
		border: 2px solid var(--ink);
		border-radius: 999px;
		background: var(--signal);
		font-size: 13px;
		font-weight: 800;
		white-space: nowrap;
		pointer-events: none;
		will-change: transform;
	}
	.packet.del {
		background: var(--ink);
		color: var(--paper);
	}
	.packet.square {
		border-radius: 3px;
	}
	.packet.diamond {
		border-radius: 3px;
		clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%);
		padding: 0 16px;
		border: 0;
		background: var(--ink);
		color: var(--signal);
	}
</style>
