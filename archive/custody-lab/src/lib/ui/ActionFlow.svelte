<script lang="ts" module>
	import type { Values } from '#lib/shared/actions.ts';

	export type FlowRequest =
		| { kind: 'action'; actionId: string; prefill: Values }
		| { kind: 'raw'; op: 'create' | 'put'; collection: string; rkey?: string; record: Record<string, unknown>; replaces?: string }
		| { kind: 'delete'; uri: string };
</script>

<script lang="ts">
	// Form, signing sheet, confirmation. Every action signs exactly one record,
	// and shows that exact record before anything is sent.
	import { untrack } from 'svelte';
	import type { Account, WriteResult } from '#lib/shared/types.ts';
	import type { Net } from '#lib/client/net.svelte.ts';
	import { api, ApiError } from '#lib/client/api.ts';
	import { ACTION_BY_ID, withDefaults, type Built, type Ctx } from '#lib/shared/actions.ts';
	import { parseAtUri } from '#lib/shared/nsid.ts';
	import { domainTerm, say } from '#lib/shared/story.ts';
	import FieldInput from './FieldInput.svelte';
	import Hops from './Hops.svelte';
	import Id from './Id.svelte';
	import Json from './Json.svelte';
	import TypeTag from './TypeTag.svelte';

	let { net, me, request, onclose }: { net: Net; me: Account; request: FlowRequest; onclose: () => void } = $props();

	const action = $derived(request.kind === 'action' ? ACTION_BY_ID.get(request.actionId) : undefined);
	const opened = new Date().toISOString();
	let edits = $state<Values>({});
	// A flow is created for one request and thrown away afterwards, so the request is read once.
	const first = untrack(() => request);
	let step = $state<'form' | 'sheet' | 'done'>(first.kind === 'action' ? 'form' : 'sheet');
	let built = $state.raw<Built | null>(
		first.kind === 'raw' ? { op: first.op, collection: first.collection, rkey: first.rkey, record: first.record, replaces: first.replaces } : null
	);
	let said = $state('');
	let problem = $state<{ message: string; hint?: string } | null>(null);
	let busy = $state(false);
	let result = $state.raw<WriteResult | null>(null);

	const ctx = $derived<Ctx>({ me, world: net.view, now: opened });
	const values = $derived(action ? withDefaults(action, ctx, { ...(request.kind === 'action' ? request.prefill : {}), ...edits }) : {});
	const fields = $derived(action ? action.fields(ctx, values) : []);
	const missing = $derived(
		fields.filter((f) => {
			if (!f.required) return false;
			const v = values[f.name];
			if (f.type === 'multi') return !Array.isArray(v) || !v.length;
			if (f.type === 'allocations') return !Object.values((v ?? {}) as Record<string, string>).some((x) => String(x ?? '').trim());
			if (f.type === 'digest') return !v?.digest;
			return v === undefined || v === null || String(v).trim() === '';
		})
	);

	const target = $derived(request.kind === 'delete' ? net.world.byUri.get(request.uri) : undefined);
	const label = $derived(
		action?.label ?? (request.kind === 'delete' ? 'Delete record' : request.kind === 'raw' && request.op === 'put' ? 'Replace record' : 'Publish record')
	);
	const readOnly = $derived(!!net.network?.readOnly);

	function review() {
		problem = null;
		if (!action) return;
		try {
			const now = new Date().toISOString();
			const c = { ...ctx, now };
			built = action.build(values, c);
			said = action.say(values, c);
			step = 'sheet';
		} catch (e) {
			problem = { message: (e as Error).message };
		}
	}

	async function sign() {
		problem = null;
		busy = true;
		try {
			if (request.kind === 'delete') {
				const at = parseAtUri(request.uri)!;
				result = await api.write({ actor: me.key!, op: 'delete', collection: at.collection, rkey: at.rkey });
			} else if (built) {
				result = await api.write({ actor: me.key!, op: built.op, collection: built.collection, rkey: built.rkey, record: built.record });
			}
			step = 'done';
		} catch (e) {
			problem = { message: (e as Error).message, hint: e instanceof ApiError ? e.hint : undefined };
		} finally {
			busy = false;
		}
	}

	const event = $derived(net.event(result?.eventId));
	const where = $derived(
		request.kind === 'delete'
			? request.uri
			: built
				? `at://${me.did}/${built.collection}/${built.rkey ?? '(a new TID, chosen by your PDS)'}`
				: ''
	);
</script>

<div class="flow scroll">
	<header>
		<button class="btn slim quiet" onclick={onclose}>{step === 'done' ? 'Done' : 'Cancel'}</button>
		<h2>{label}</h2>
		<ol class="steps" aria-label="Progress">
			{#if request.kind === 'action'}<li class:on={step === 'form'}>Fill in</li>{/if}
			<li class:on={step === 'sheet'}>Review</li>
			<li class:on={step === 'done'}>Published</li>
		</ol>
	</header>

	{#if step === 'form' && action}
		<p class="intro">{action.intro}</p>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				review();
			}}
		>
			{#each fields as f (f.name)}
				<FieldInput field={f} value={values[f.name]} onchange={(v) => (edits = { ...edits, [f.name]: v })} />
			{/each}
			{#if problem}<p class="notice stop" role="alert">{problem.message}</p>{/if}
			<div class="foot">
				{#if missing.length}<p class="small muted">Still needed: {missing.map((f) => f.label.toLowerCase()).join(', ')}.</p>{/if}
				<button class="btn primary" disabled={missing.length > 0}>Review what you will sign</button>
			</div>
		</form>
	{:else if step === 'sheet'}
		<section class="sheet">
			<h3>What you are saying</h3>
			{#if request.kind === 'delete'}
				<p class="says">Remove this record from my repo.</p>
				{#if target}<p class="small muted">{domainTerm(target, net.world)}: {say(target, net.world)}</p>{/if}
				<p class="notice warn">Records elsewhere that point at it will point at nothing. Their owners cannot stop you: it is your repo.</p>
			{:else if said}
				<p class="says">{said}</p>
			{:else}
				<p class="says">A record composed by hand.</p>
			{/if}

			{#if built}
				<h3>What gets signed</h3>
				<p><TypeTag nsid={built.collection} term={domainTerm({ collection: built.collection, value: built.record }, net.view)} /></p>
				<Json value={built.record} />
				<p class="small muted">This is the whole record. Nothing else is sent, and nothing is added afterwards.</p>
			{/if}

			<h3>Where it goes</h3>
			<p class="mono where">{where}</p>
			<p class="small muted">
				{#if request.kind === 'delete'}
					Your PDS removes the record and signs a new commit of your repo.
				{:else if built?.op === 'put'}
					Your PDS replaces the record and signs a new commit. The record gets a new CID{#if built.replaces}; the current one is <Id value={built.replaces} kind="cid" />{/if}. Seals that point at the old version will show as broken.
				{:else}
					Your PDS adds the record to your repo and signs the commit with your repo's signing key. Nobody else can write here.
				{/if}
			</p>

			{#if problem}
				<div class="notice stop" role="alert">
					<p><b>{problem.message}</b></p>
					{#if problem.hint}<p>{problem.hint}</p>{/if}
				</div>
			{/if}
			{#if readOnly}<p class="notice warn">This showing is read-only, so nothing can be signed.</p>{/if}

			<div class="foot">
				{#if request.kind === 'action'}<button class="btn" onclick={() => (step = 'form')} disabled={busy}>Back</button>{/if}
				<button class="btn primary" onclick={sign} disabled={busy || readOnly}>{busy ? 'Signing…' : request.kind === 'delete' ? 'Sign and delete' : 'Sign and publish'}</button>
			</div>
			<p class="small muted">
				Demo session: this app's server holds the sign-in for {me.handle.split('.')[0]}. A production app would ask for it with AT Protocol OAuth.
			</p>
		</section>
	{:else if step === 'done' && result}
		<section class="sheet">
			<p class="ok"><span class="mark ok">✓ {label}: published</span></p>
			<dl>
				<dt>AT-URI</dt>
				<dd><Id value={result.uri} full /></dd>
				{#if result.cid}
					<dt>CID</dt>
					<dd><Id value={result.cid} full /></dd>
				{/if}
				{#if result.rev}
					<dt>rev</dt>
					<dd class="mono">{result.rev}</dd>
				{/if}
			</dl>
			<h3>Where it has been seen</h3>
			{#if event}
				<Hops {event} stations={net.stations} now={net.now} list />
				<p class="small muted">Other parties' apps read from the index. They see this once the last hop reports it.</p>
			{:else}
				<p class="small muted">Waiting for the first report…</p>
			{/if}
			<div class="foot"><button class="btn primary" onclick={onclose}>Done</button></div>
		</section>
	{/if}
</div>

<style>
	.flow {
		position: absolute;
		inset: 0;
		z-index: 10;
		background: var(--panel);
		display: flex;
		flex-direction: column;
	}
	header {
		position: sticky;
		top: 0;
		z-index: 1;
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 2px 8px;
		align-items: center;
		padding: 8px 12px;
		background: var(--signal);
		border-bottom: 2px solid var(--ink);
	}
	header h2 {
		font-size: 20px;
	}
	.steps {
		grid-column: 1 / -1;
		display: flex;
		gap: 6px;
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: 14px;
	}
	.steps li {
		padding: 1px 10px;
		border: 1.5px solid var(--ink);
		border-radius: 999px;
		background: transparent;
	}
	.steps li.on {
		background: var(--ink);
		color: var(--paper);
		font-weight: 700;
	}
	.intro {
		padding: 12px 14px 0;
		font-size: 16px;
	}
	form,
	.sheet {
		display: grid;
		gap: 12px;
		padding: 12px 14px 24px;
	}
	.foot {
		position: sticky;
		bottom: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
		justify-content: flex-end;
		margin: 0 -14px;
		padding: 10px 14px;
		background: var(--panel);
		border-top: 1.5px solid var(--hair);
	}
	.foot p {
		flex: 1 1 100%;
	}
	.says {
		font-size: 20px;
		font-weight: 600;
		line-height: 1.3;
		padding: 12px 14px;
		background: var(--paper);
		border-left: 4px solid var(--signal);
	}
	.where {
		overflow-wrap: anywhere;
		padding: 8px 10px;
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
	}
	h3 {
		margin-top: 4px;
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
	.ok .mark {
		font-size: 18px;
		padding: 4px 14px;
	}
</style>
