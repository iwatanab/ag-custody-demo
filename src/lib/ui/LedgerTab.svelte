<script lang="ts">
	// The ledger nobody stores. It is recomputed from the records every time one
	// changes, and every line opens to the records that produce it.
	import type { Net } from '#lib/client/net.svelte.ts';
	import type { OriginInfo } from '#lib/shared/world.ts';

	let { net, onopen }: { net: Net; onopen: (v: string) => void } = $props();

	const w = $derived(net.view);
	const fmt = (n: number) => n.toLocaleString('en-US');
	const day = (s?: string) => (s ? s.slice(0, 10) : '?');
	const STATUS: Record<OriginInfo['status'], { word: string; tone: string; glyph: string }> = {
		unregistered: { word: 'no exclusivity decision', tone: 'idle', glyph: '…' },
		encumbered: { word: 'encumbered: conflict', tone: 'stop', glyph: '!' },
		registered: { word: 'exclusive, not verified', tone: 'idle', glyph: '…' },
		verified: { word: 'verified, not issued', tone: 'idle', glyph: '…' },
		issued: { word: 'issued', tone: 'ok', glyph: '✓' },
		retired: { word: 'fully retired', tone: 'ok', glyph: '✓' }
	};
</script>

<div class="ledger scroll">
	<p class="lead">
		Derived from {w.rows.length} records {net.indexUp ? 'in the index' : 'on the PDS'}. Nothing here is stored: any viewer who reads the same records gets the same ledger.
	</p>

	{#if !w.origins.length}
		<p class="empty">No field-season is published yet, so there is nothing to account for. Publish the storyline, or start a season in a farm's app.</p>
	{/if}

	{#each w.origins as o (o.uri)}
		<section class="origin">
			<header>
				<button class="title" onclick={() => onopen(o.uri)}>{o.title}</button>
				<span class="mark {STATUS[o.status].tone}">{STATUS[o.status].glyph} {STATUS[o.status].word}</span>
			</header>
			<p class="small muted">
				{w.handle(o.owner)}, {day(o.start)} to {day(o.end)}{#if o.cell}, public cell <span class="mono">{o.cell}</span>{/if}
			</p>
			<ol class="chain">
				<li class:done={!!o.field?.award} class:bad={!!o.field?.conflict && !o.field?.award}>
					<span class="step">Exclusivity</span>
					{#if o.field?.award}
						<button class="lnk" onclick={() => onopen(o.field!.award!.uri)}>awarded by {w.handle(o.field.award.by)}</button>
					{:else if o.field?.conflict}
						<button class="lnk" onclick={() => onopen(o.field!.conflict!.uri)}>conflict reported by {w.handle(o.field.conflict.did)}</button>
					{:else}<span class="muted">none</span>{/if}
				</li>
				<li class:done={!!o.harvest}>
					<span class="step">Harvest</span>
					{#if o.harvest}<button class="lnk" onclick={() => onopen(o.harvest!.uri)}>{fmt(o.harvested)} {o.unit}</button>{:else}<span class="muted">none</span>{/if}
				</li>
				<li class:done={!!o.score}>
					<span class="step">Score</span>
					{#if o.score}
						<button class="lnk" onclick={() => onopen(o.score!.uri)}>{fmt(Number(o.score.value?.value))} {o.score.value?.unit}</button>
					{:else}<span class="muted">none</span>{/if}
				</li>
				<li class:done={!!o.verification && !o.verificationBroken.length && !!o.accreditation} class:bad={!!o.verification && (o.verificationBroken.length > 0 || !o.accreditation)}>
					<span class="step">Verification</span>
					{#if o.verification}
						<button class="lnk" onclick={() => onopen(o.verification!.uri)}>by {w.handle(o.verification.did)}</button>
						{#if !o.accreditation}<span class="mark stop">! not accredited</span>{/if}
						{#if o.verificationBroken.length}<span class="mark stop">! {o.verificationBroken.length} seal broken</span>{/if}
					{:else}<span class="muted">none</span>{/if}
				</li>
				<li class:done={!!o.issuance && !o.issuanceBroken.length} class:bad={o.issuanceBroken.length > 0}>
					<span class="step">Issued</span>
					{#if o.issuance}
						<button class="lnk" onclick={() => onopen(o.issuance!.uri)}>{fmt(o.issued)} {o.unit}, {o.issuance.value?.serial}</button>
						{#if o.issuanceBroken.length}<span class="mark stop">! seal broken: {o.issuanceBroken.map((s) => s.path).join(', ')}</span>{/if}
					{:else}<span class="muted">none</span>{/if}
				</li>
				<li class:done={o.retired > 0}>
					<span class="step">Retired</span>
					{#if o.retirements.length}
						<span class="rets">
							{#each o.retirements as r (r.rec.uri + r.origin)}
								<button class="lnk" onclick={() => onopen(r.rec.uri)}>
									{fmt(r.qty)} under {r.regime} by {w.handle(r.by)}
								</button>
								<span class="mark {r.status === 'witnessed' ? 'ok' : r.status === 'rejected' ? 'stop' : 'idle'}">
									{r.status === 'witnessed' ? '✓ witnessed' : r.status === 'rejected' ? '! rejected' : '… awaiting witness'}
								</span>
							{/each}
						</span>
					{:else}<span class="muted">none</span>{/if}
				</li>
			</ol>
			{#if o.issuance}<p class="out"><b>{fmt(o.outstanding)} {o.unit}</b> outstanding of {fmt(o.issued)} issued</p>{/if}
		</section>
	{/each}

	{#if w.balances.length}
		<h3>Who holds what</h3>
		<p class="small muted">Per holder and origin: received, passed on, used up. A transfer counts as received only once the receiver acknowledges it.</p>
		<table>
			<thead>
				<tr><th>Holder</th><th>Origin</th><th class="n">In</th><th class="n">Out</th><th class="n">Retired</th><th class="n">Holds</th></tr>
			</thead>
			<tbody>
				{#each w.balances as b (b.did + b.origin)}
					<tr class:over={b.balance < 0}>
						<td><button class="lnk" onclick={() => onopen(b.did)}>{w.handle(b.did)}</button></td>
						<td><button class="lnk" onclick={() => onopen(b.origin)}>{w.origin(b.origin)?.short ?? 'unknown'}</button></td>
						<td class="n">{fmt(b.inbound)}</td>
						<td class="n">{fmt(b.outbound)}</td>
						<td class="n">{fmt(b.retired)}</td>
						<td class="n"><b>{fmt(b.balance)}</b>{#if b.balance < 0}<span class="mark stop">! over-allocated</span>{/if}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	<h3>Flags</h3>
	{#if w.flags.length}
		<ul class="flags">
			{#each w.flags as f, i (i)}
				<li>
					<span class="mark {f.kind === 'collision' ? 'warn' : 'stop'}">! {f.title}</span>
					<span>{f.text}</span>
					<span class="refs">
						{#each f.uris as u, k (u + k)}<button class="lnk small" onclick={() => onopen(u)}>record {k + 1}</button>{/each}
					</span>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">Nothing is flagged. No conflict, broken seal, over-allocation or rejected retirement is on the network.</p>
	{/if}
</div>

<style>
	.ledger {
		height: 100%;
		padding: 12px 16px 28px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.lead {
		font-size: 14px;
		color: var(--muted);
	}
	.empty {
		padding: 16px 0;
		color: var(--muted);
	}
	.origin {
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		padding: 12px 14px;
		background: var(--paper);
		display: grid;
		gap: 6px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 12px;
		align-items: center;
	}
	.title {
		border: 0;
		background: none;
		padding: 0;
		font-size: 18px;
		font-weight: 800;
		cursor: pointer;
		text-align: left;
		text-decoration: underline;
		text-decoration-thickness: 1.5px;
		text-underline-offset: 3px;
	}
	.chain {
		list-style: none;
		margin: 4px 0 0;
		padding: 0;
		display: grid;
		gap: 0;
	}
	.chain li {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 10px;
		align-items: baseline;
		padding: 5px 0 5px 22px;
		border-left: 3px solid var(--hair);
		position: relative;
		margin-left: 6px;
	}
	.chain li::before {
		content: '';
		position: absolute;
		left: -8.5px;
		top: 11px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		border: 2px solid var(--rail);
		background: var(--paper);
	}
	.chain li.done {
		border-left-color: var(--clear);
	}
	.chain li.done::before {
		background: var(--clear);
		border-color: var(--clear);
	}
	.chain li.bad {
		border-left-color: var(--stop);
	}
	.chain li.bad::before {
		background: var(--stop);
		border-color: var(--stop);
		border-radius: 2px;
	}
	.step {
		width: 96px;
		font-weight: 700;
		font-size: 14px;
	}
	.rets {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 8px;
		align-items: baseline;
	}
	.lnk {
		border: 0;
		background: none;
		padding: 0;
		color: var(--id);
		text-decoration: underline;
		text-underline-offset: 2px;
		cursor: pointer;
		text-align: left;
		font-size: inherit;
	}
	.out {
		font-size: 14px;
	}
	h3 {
		margin-top: 10px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--paper);
		border: 1.5px solid var(--ink);
	}
	th,
	td {
		padding: 6px 10px;
		text-align: left;
		border-bottom: 1px solid var(--hair);
		font-size: 14px;
	}
	th {
		font-weight: 700;
		border-bottom: 1.5px solid var(--ink);
	}
	.n {
		text-align: right;
		white-space: nowrap;
	}
	tr.over td {
		background: var(--stop-soft);
	}
	tr.over .mark {
		margin-left: 8px;
	}
	.flags {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.flags li {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 10px;
		align-items: baseline;
		padding: 10px 12px;
		background: var(--paper);
		border-left: 4px solid var(--stop);
		font-size: 14px;
	}
	.refs {
		display: inline-flex;
		gap: 10px;
	}
</style>
