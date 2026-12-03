<script lang="ts" module>
	import type { StationId } from '#lib/shared/types.ts';

	export type Sel =
		| { kind: 'record'; uri: string }
		| { kind: 'event'; id: string }
		| { kind: 'station'; id: StationId }
		| { kind: 'account'; did: string }
		| { kind: 'lexicon'; id: string }
		| null;

	/** Turn any identifier into the thing it names. */
	export function selFor(value: string): Sel {
		if (/^at:\/\/[^/]+\/[^/]+\/[^/]+$/.test(value)) return { kind: 'record', uri: value };
		if (value.startsWith('did:')) return { kind: 'account', did: value };
		if (/^[a-z]+(\.[a-zA-Z0-9-]+){2,}$/.test(value)) return { kind: 'lexicon', id: value };
		return null;
	}
</script>

<script lang="ts">
	// Everything behind one thing on screen: what it says, the exact record,
	// what it points at, what points at it, and how it travelled.
	import type { NetEvent } from '#lib/shared/types.ts';
	import type { Net } from '#lib/client/net.svelte.ts';
	import { api } from '#lib/client/api.ts';
	import { ago, clock, effective, hops, ms, stuckAt } from '#lib/client/trace.ts';
	import { ROLES } from '#lib/shared/actions.ts';
	import { parseAtUri } from '#lib/shared/nsid.ts';
	import { domainTerm, headline, say } from '#lib/shared/story.ts';
	import { STATIONS, TYPES } from '#lib/shared/terms.ts';
	import { mentionsOf, referrers, sealsOf } from '#lib/shared/world.ts';
	import Hops from './Hops.svelte';
	import Id from './Id.svelte';
	import Json from './Json.svelte';
	import TypeTag from './TypeTag.svelte';

	let {
		net,
		sel,
		onopen,
		onreplay,
		onlaunch,
		onclose
	}: {
		net: Net;
		sel: Sel;
		onopen: (value: string) => void;
		onreplay?: (e: NetEvent) => void;
		onlaunch?: (key: string, edit?: string) => void;
		onclose?: () => void;
	} = $props();

	const event = $derived.by(() => {
		if (sel?.kind === 'event') return net.event(sel.id);
		if (sel?.kind === 'record') {
			for (let i = net.events.length - 1; i >= 0; i--) if (net.events[i].uri === sel.uri) return net.events[i];
		}
		return undefined;
	});
	const record = $derived(sel?.kind === 'record' ? net.records.get(sel.uri) : event?.uri && event.op !== 'delete' ? net.records.get(event.uri) : undefined);
	const world = $derived(net.world);
	const seals = $derived(record ? sealsOf(record, world.byUri) : []);
	const mentions = $derived(record ? mentionsOf(record).filter((m) => m.path !== '$type') : []);
	const back = $derived(record ? referrers(world, record.uri) : []);
	const owner = $derived(net.account(record?.did ?? event?.did));
	const stuck = $derived(event ? stuckAt(event, net.stations, net.now) : null);
	const wire = $derived.by(() => {
		if (!event || event.kind !== 'commit') return null;
		const s = effective(event);
		return {
			firehose: {
				$type: 'com.atproto.sync.subscribeRepos#commit',
				seq: event.sightings.relay?.seq ?? event.sightings.pds?.seq ?? '(not seen on a firehose yet)',
				repo: event.did,
				rev: event.rev,
				commit: event.commit ? { $link: event.commit } : '(not captured)',
				ops: [{ action: event.op, path: `${event.collection}/${event.rkey}`, cid: event.cid ? { $link: event.cid } : null }],
				time: event.time ?? '(not captured)'
			},
			jetstream: s.jetstream
				? {
						did: event.did,
						time_us: s.jetstream.timeUs ?? '(simulated)',
						kind: 'commit',
						commit: { rev: event.rev, operation: event.op, collection: event.collection, rkey: event.rkey, ...(event.cid ? { cid: event.cid } : {}) }
					}
				: null
		};
	});

	// Things fetched on demand.
	let identity = $state<{ did: string; document?: unknown; log?: unknown[]; error?: string } | null>(null);
	let lexicon = $state<{ id: string; doc?: unknown; error?: string } | null>(null);
	let history = $state<{ uri: string; versions?: { id: string; cid: string; action: string; observedAt: string }[]; error?: string } | null>(null);

	$effect(() => {
		if (sel?.kind === 'account') {
			const did = sel.did;
			if (identity?.did !== did) {
				identity = { did };
				api.identity(did).then(
					(r) => identity?.did === did && (identity = { did, ...r }),
					(e) => identity?.did === did && (identity = { did, error: e.message })
				);
			}
		} else if (sel?.kind === 'lexicon') {
			const id = sel.id;
			if (lexicon?.id !== id) {
				lexicon = { id };
				api.lexicon(id).then(
					(r) => lexicon?.id === id && (lexicon = { id, doc: r.lexicon }),
					(e) => lexicon?.id === id && (lexicon = { id, error: e.message })
				);
			}
		}
	});

	const plcLog = $derived((identity?.log ?? []) as { createdAt?: string; cid?: string; nullified?: boolean; operation?: { type?: string } }[]);

	function askHistory(uri: string) {
		history = { uri };
		api.history(uri).then(
			(r) => (history = { uri, versions: r.versions, error: r.error }),
			(e) => (history = { uri, error: e.message })
		);
	}

	const sealWord = { intact: 'intact', broken: 'broken', missing: 'target missing' } as const;
	const sealTone = { intact: 'ok', broken: 'stop', missing: 'warn' } as const;
	const sealHelp = {
		intact: 'The target still has the CID that was signed.',
		broken: 'The target changed after this was signed. Its CID no longer matches.',
		missing: 'The target is not on this network, or was deleted.'
	} as const;
	const howWord = { observed: 'reported by the service', inferred: 'inferred from its cursor', implied: 'implied by a later hop', simulated: 'simulated' } as const;
	const recordsOf = (did: string) => {
		const m = new Map<string, number>();
		for (const r of net.records.values()) if (r.did === did) m.set(r.collection, (m.get(r.collection) ?? 0) + 1);
		return [...m.entries()].sort();
	};
</script>

<aside class="insp scroll">
	{#if onclose}<button class="btn slim quiet close" onclick={onclose}>Close</button>{/if}

	{#if !sel}
		<div class="hello">
			<h2>Nothing selected</h2>
			<p class="muted">Choose a station, a repo, an event or a record. Everything on screen opens to what is behind it.</p>
		</div>
	{:else if sel.kind === 'station'}
		{@const st = net.stations[sel.id]}
		{@const info = STATIONS[sel.id]}
		<header>
			<h2>{info.name}</h2>
			{#if !st?.configured}
				<span class="mark idle">– not configured</span>
			{:else if st.simulated}
				<span class="mark warn">◇ simulated</span>
			{:else if st.reachable}
				<span class="mark ok">✓ reachable since {clock(st.since ?? net.now)}</span>
			{:else if st.reachable === false}
				<span class="mark stop">! not reachable since {clock(st.since ?? net.now)}</span>
			{:else}
				<span class="mark idle">… checking</span>
			{/if}
		</header>
		{#if st?.url}<p class="mono">{st.url}</p>{/if}
		{#if st?.note}<p class="notice stop">{st.note}</p>{/if}
		{#if st?.simulated}
			<p class="notice warn">
				This is a stand-in for local development. It derives its sightings from the PDS's own event stream after a short delay. No real {info.name} is running.
			</p>
		{/if}
		<h3>What it does</h3>
		<p>{info.does}</p>
		<h3>How this app observes it</h3>
		<p>{info.observed}</p>
		{#if info.limit}
			<h3>What cannot be observed</h3>
			<p>{info.limit}</p>
		{/if}
		{#if st?.facts.length}
			<h3>What it reported</h3>
			<table>
				<thead><tr><th>Value</th><th>From</th><th>Heard</th></tr></thead>
				<tbody>
					{#each st.facts as f (f.key)}
						<tr><td><b>{f.value}</b> {f.label}</td><td class="mono">{f.source}</td><td class="small muted">{ago(f.at, net.now)}</td></tr>
					{/each}
				</tbody>
			</table>
		{/if}
		<p class="small"><a href={info.source} target="_blank" rel="noreferrer">Read the source documentation</a></p>
	{:else if sel.kind === 'account'}
		{@const a = net.account(sel.did)}
		<header>
			<h2>{a ? a.handle : 'Unknown account'}</h2>
			{#if a?.role}<span class="mark idle">{ROLES[a.role].label}</span>{/if}
		</header>
		<dl>
			<dt>DID</dt>
			<dd><Id value={sel.did} full /></dd>
			{#if a}
				<dt>Handle</dt>
				<dd class="mono">{a.handle}</dd>
				<dt>rev</dt>
				<dd class="mono">{a.rev ?? 'none yet'}</dd>
			{/if}
		</dl>
		{#if a?.about}<p>{a.about}.</p>{/if}
		{#if a?.key && a.session}
			<p><button class="btn slim" onclick={() => onlaunch?.(a.key!)}>Open {a.handle.split('.')[0]}'s app</button></p>
		{:else if a}
			<p class="notice">
				{a.key ? 'This demo account exists, but the server has no session for it.' : 'This is not a demo account. The server holds no password for it, so nothing here can sign as it.'}
			</p>
		{/if}
		<h3>Repo</h3>
		{#if recordsOf(sel.did).length}
			<ul class="plain">
				{#each recordsOf(sel.did) as [c, n] (c)}
					<li><button class="rowbtn" onclick={() => onopen(c)}><TypeTag nsid={c} compact /> <b>{n}</b></button></li>
				{/each}
			</ul>
		{:else}
			<p class="muted">No records yet.</p>
		{/if}
		<h3>DID document</h3>
		{#if identity?.error}
			<p class="notice stop">{identity.error}</p>
		{:else if identity?.document}
			<p class="small muted">From the PLC directory, just now. This is what every service resolves to find the account's key and its PDS.</p>
			<Json value={identity.document} />
			<h3>Operations in the directory</h3>
			<ol class="ops">
				{#each plcLog as op (op.cid)}
					<li><span class="mono">{op.createdAt?.replace('T', ' ').slice(0, 19)}</span> {op.operation?.type}{op.nullified ? ' (nullified)' : ''} <Id value={op.cid ?? ''} kind="cid" /></li>
				{/each}
			</ol>
		{:else}
			<p class="muted">Asking the PLC directory…</p>
		{/if}
	{:else if sel.kind === 'lexicon'}
		{@const info = TYPES[sel.id]}
		<header><h2>{info?.term ?? 'Lexicon'}</h2></header>
		<p><TypeTag nsid={sel.id} term="" /></p>
		{#if info}<p>{info.grammar}. {info.gloss}</p>{/if}
		{#if lexicon?.error}
			<p class="notice stop">{lexicon.error}</p>
		{:else if lexicon?.doc}
			<p class="small muted">The schema this app checks records against before asking a PDS to sign. Hyperindex checks against its own copy.</p>
			<Json value={lexicon.doc} {onopen} />
		{:else}
			<p class="muted">Loading the Lexicon…</p>
		{/if}
	{:else}
		{#if record}
			<header>
				<h2>{domainTerm(record, world)}</h2>
				{#if net.indexUp}
					{#if record.indexed?.status === 'valid'}
						<span class="mark ok">✓ in the index, valid</span>
					{:else if record.indexed?.status === 'invalid' || record.indexed?.status === 'validation_error'}
						<span class="mark stop" title={record.indexed.error}>! in the index, invalid</span>
					{:else if record.indexed?.status === 'unknown_schema'}
						<span class="mark warn">? in the index, unknown schema</span>
					{:else if record.indexed}
						<span class="mark ok">✓ in the index</span>
					{:else}
						<span class="mark warn">! on the PDS, not in the index</span>
					{/if}
				{:else}
					<span class="mark idle">– index not available</span>
				{/if}
			</header>
			<p><button class="rowbtn" onclick={() => onopen(record.collection)}><TypeTag nsid={record.collection} term="" /></button></p>
			<p class="says">{say(record, world)}</p>
			{#if record.indexed?.error}<p class="notice stop">The index says: {record.indexed.error}</p>{/if}
			{#if record.indexed?.status === 'unknown_schema'}
				<p class="notice warn">The index holds this record but has no Lexicon for {record.collection}. Upload the Lexicon to Hyperindex and restart it.</p>
			{/if}
			<dl>
				<dt>Signed by</dt>
				<dd><button class="rowbtn" onclick={() => onopen(record.did)}><b>{world.handle(record.did)}</b></button> <Id value={record.did} /></dd>
				<dt>AT-URI</dt>
				<dd><Id value={record.uri} full /></dd>
				<dt>CID</dt>
				<dd><Id value={record.cid} full /></dd>
				{#if record.rev}
					<dt>rev</dt>
					<dd class="mono">{record.rev}</dd>
				{/if}
			</dl>
		{:else if event}
			<header>
				<h2>
					{event.kind === 'commit' ? `Deleted ${TYPES[event.collection ?? '']?.term ?? 'record'}` : event.kind === 'plc' ? 'PLC operation' : `#${event.kind} event`}
				</h2>
			</header>
			<dl>
				<dt>Account</dt>
				<dd><button class="rowbtn" onclick={() => onopen(event.did)}><b>{world.handle(event.did)}</b></button> <Id value={event.did} /></dd>
				{#if event.uri}
					<dt>AT-URI</dt>
					<dd><Id value={event.uri} full /></dd>
				{/if}
				{#if event.plc}
					<dt>Operation</dt>
					<dd>{event.plc.type} <Id value={event.plc.cid} kind="cid" /></dd>
				{/if}
				{#if event.kind === 'account'}
					<dt>Status</dt>
					<dd>{event.active === false ? `not active (${event.status ?? 'no reason given'})` : 'active'}</dd>
				{/if}
			</dl>
			<p class="says">
				{#if event.kind === 'identity'}The account's handle or DID document changed. Services refresh what they know about it.
				{:else if event.kind === 'account'}The PDS announced this account's hosting status.
				{:else if event.kind === 'plc'}The directory logged a signed operation for this DID. The DID document is rebuilt from the log.
				{:else}The record was deleted from the repo. Records elsewhere that point at it now point at nothing.{/if}
			</p>
		{:else}
			<header><h2>Not on the network</h2></header>
			<p class="muted">
				{sel.kind === 'record' ? 'No record with this AT-URI is on the PDS. It may have been deleted, or it lives on another network.' : 'This event is no longer in the log.'}
			</p>
			{#if sel.kind === 'record'}<p><Id value={sel.uri} full /></p>{/if}
		{/if}

		{#if event}
			<h3>Journey</h3>
			<Hops {event} stations={net.stations} now={net.now} />
			{#if stuck}<p class="notice stop">{stuck.text}</p>{/if}
			<table>
				<thead><tr><th>Service</th><th>How this app knows</th><th>Observed</th></tr></thead>
				<tbody>
					{#if event.origin}
						<tr>
							<td>App</td>
							<td>{event.origin.via === 'storyline' ? 'published from the storyline' : `signed in ${net.byKey(event.origin.actor)?.handle.split('.')[0] ?? event.origin.actor}'s app`}</td>
							<td class="mono">{clock(event.origin.at)}</td>
						</tr>
					{/if}
					{#each hops(event, net.stations, net.now) as h (h.station)}
						<tr class:dim={!h.sighting}>
							<td>{STATIONS[h.station].name}</td>
							<td>
								{#if h.sighting}
									{howWord[h.sighting.how]}{#if h.sighting.seq !== undefined}, seq {h.sighting.seq}{/if}{#if h.sighting.status}, {h.sighting.status.replace('_', ' ')}{/if}
									{#if h.sighting.note}<span class="small muted block">{h.sighting.note}</span>{/if}
								{:else}
									{h.state === 'off' ? h.detail : h.state === 'stuck' ? 'not seen' : 'not seen yet'}
								{/if}
							</td>
							<td class="mono">{h.sighting ? (h.station === 'pds' ? clock(h.sighting.at) : ms(h.after)) : ''}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<p class="small muted">Times are when this app's server observed each hop, not the service's own clock.</p>
			{#if wire}
				<details>
					<summary>On the wire</summary>
					<p class="small muted">
						On the firehose this is a <span class="mono">com.atproto.sync.subscribeRepos#commit</span> message: DAG-CBOR, carrying the signed commit and the record's blocks. These are its fields as this app decoded them.
					</p>
					<Json value={wire.firehose} {onopen} />
					{#if wire.jetstream}
						<p class="small muted">Jetstream re-emits the same change as plain JSON, without the signature or the proof. The record body is left out here.</p>
						<Json value={wire.jetstream} {onopen} />
					{/if}
				</details>
			{/if}
			{#if onreplay && effective(event).pds}
				<p><button class="btn slim" onclick={() => onreplay(event)}>Replay on the map</button></p>
			{/if}
		{:else if record}
			<h3>Journey</h3>
			<p class="muted small">Published before this server started watching, so no journey was observed.</p>
		{/if}

		{#if record}
			{#if seals.length || mentions.length}
				<h3>Points at</h3>
				<ul class="plain">
					{#each seals as s (s.path)}
						{@const target = world.byUri.get(s.to)}
						<li class="ref">
							<span class="mono path">{s.path}</span>
							<button class="rowbtn" onclick={() => onopen(s.to)}>
								{#if target}<b>{domainTerm(target, world)}</b> {headline(target, world)}{:else}<Id value={s.to} />{/if}
							</button>
							<span class="mark {sealTone[s.state]}" title={sealHelp[s.state]}>{s.state === 'intact' ? '✓' : '!'} seal {sealWord[s.state]}</span>
							{#if s.state === 'broken'}
								<span class="small block">Signed against <Id value={s.cid} kind="cid" />. The target is now <Id value={s.currentCid ?? ''} kind="cid" />.</span>
							{/if}
						</li>
					{/each}
					{#each mentions as m (m.path)}
						<li class="ref">
							<span class="mono path">{m.path}</span>
							{#if m.kind === 'did'}
								<button class="rowbtn" onclick={() => onopen(m.value)}><b>{world.handle(m.value)}</b></button> <Id value={m.value} />
							{:else if m.value.startsWith('http')}
								<a href={m.value} target="_blank" rel="noreferrer" class="mono">{m.value}</a>
							{:else}
								<span class="mono">{m.value}</span>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}

			<h3>Pointed at by</h3>
			{#if back.length}
				<ul class="plain">
					{#each back as b (b.row.uri + b.seal.path)}
						<li class="ref">
							<button class="rowbtn" onclick={() => onopen(b.row.uri)}>
								<b>{domainTerm(b.row, world)}</b> by {world.handle(b.row.did)}
							</button>
							<span class="mono path">{b.seal.path}</span>
							<span class="mark {sealTone[b.seal.state]}" title={sealHelp[b.seal.state]}>{b.seal.state === 'intact' ? '✓' : '!'} seal {sealWord[b.seal.state]}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted small">No record points at this one.</p>
			{/if}

			<h3>The record</h3>
			<Json value={record.value} {onopen} />

			<h3>Versions</h3>
			{#if record.versions?.length}
				<ol class="ops">
					{#each record.versions as v (v.cid)}
						<li><span class="mono">{clock(v.at)}</span> earlier <Id value={v.cid} kind="cid" /></li>
					{/each}
					<li><span class="mono">{clock(record.seenAt)}</span> current <Id value={record.cid} kind="cid" /></li>
				</ol>
			{:else}
				<p class="muted small">This server has seen one version since it started.</p>
			{/if}
			{#if net.stations.hyperindex?.configured && !net.stations.hyperindex.simulated}
				{#if history?.uri === record.uri && history.versions}
					{#if history.versions.length}
						<ol class="ops">
							{#each history.versions as v (v.id)}
								<li><span class="mono">{v.observedAt.replace('T', ' ').slice(0, 19)}</span> {v.action} <Id value={v.cid} kind="cid" /></li>
							{/each}
						</ol>
					{:else}
						<p class="muted small">The index keeps no history for this record. History is kept only for collections named in RECORD_HISTORY_COLLECTIONS.</p>
					{/if}
				{:else if history?.uri === record.uri && history.error}
					<p class="notice stop">{history.error}</p>
				{:else}
					<p><button class="btn slim" onclick={() => askHistory(record.uri)}>Ask the index for its history</button></p>
				{/if}
			{/if}

			{#if owner?.key && owner.session && !net.network?.readOnly}
				<h3>Change it</h3>
				<p class="small muted">
					Only {owner.handle.split('.')[0]} can change this record, because it lives in their repo. Editing gives it a new CID, so every seal that points at it will show as broken.
				</p>
				<p><button class="btn slim" onclick={() => onlaunch?.(owner.key!, record.uri)}>Edit in {owner.handle.split('.')[0]}'s app</button></p>
			{/if}
		{/if}
	{/if}
</aside>

<style>
	.insp {
		position: relative;
		height: 100%;
		padding: 14px 16px 24px;
		background: var(--paper);
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.close {
		position: absolute;
		top: 8px;
		right: 8px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		padding-right: 70px;
	}
	h2 {
		font-size: 22px;
	}
	h3 {
		margin-top: 10px;
		padding-top: 10px;
		border-top: 1.5px solid var(--hair);
	}
	.says {
		font-size: 18px;
		line-height: 1.35;
	}
	.hello {
		margin: auto;
		max-width: 320px;
		text-align: center;
		display: grid;
		gap: 8px;
	}
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 4px 14px;
		margin: 0;
	}
	dt {
		color: var(--muted);
		font-size: 14px;
	}
	dd {
		margin: 0;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}
	th {
		text-align: left;
		font-weight: 600;
		color: var(--muted);
		border-bottom: 1.5px solid var(--ink);
		padding: 4px 8px 4px 0;
	}
	td {
		padding: 5px 8px 5px 0;
		border-bottom: 1px solid var(--hair);
		vertical-align: top;
	}
	tr.dim td {
		color: var(--muted);
	}
	.block {
		display: block;
	}
	.plain {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.ref {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
		padding: 6px 0;
		border-bottom: 1px solid var(--hair);
	}
	.path {
		color: var(--muted);
	}
	.rowbtn {
		border: 0;
		background: none;
		padding: 2px 4px;
		margin: -2px -4px;
		border-radius: 4px;
		cursor: pointer;
		text-align: left;
		color: var(--id);
	}
	.rowbtn:hover {
		background: var(--band);
	}
	.rowbtn b {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	details {
		display: grid;
		gap: 8px;
	}
	summary {
		cursor: pointer;
		font-weight: 700;
		min-height: 36px;
		display: flex;
		align-items: center;
	}
	details[open] summary {
		margin-bottom: 4px;
	}
	details > :global(*) + :global(*) {
		margin-top: 8px;
	}
	.ops {
		margin: 0;
		padding-left: 22px;
		font-size: 14px;
		display: grid;
		gap: 3px;
	}
</style>
