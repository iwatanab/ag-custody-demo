<script lang="ts">
	// One form field, drawn from its definition. The same component serves every action.
	import type { FieldDef } from '#lib/shared/actions.ts';
	import { digestOf } from '#lib/client/api.ts';

	let { field, value, onchange }: { field: FieldDef; value: unknown; onchange: (v: unknown) => void } = $props();

	const id = $derived(`f-${field.name}`);
	const fmt = (n: number) => n.toLocaleString('en-US');
	let pasted = $state('');

	async function seal(text: string) {
		pasted = text;
		onchange(text.trim() ? { digest: await digestOf(text), bytes: new TextEncoder().encode(text).length } : null);
	}
	function toggle(v: string) {
		const cur = Array.isArray(value) ? (value as string[]) : [];
		onchange(cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
	}
	const alloc = $derived((value ?? {}) as Record<string, string>);
	const local = (iso: unknown) => (typeof iso === 'string' ? iso.slice(0, 16) : '');
	const bad = $derived(field.pattern && typeof value === 'string' && value !== '' && !field.pattern.test(value));
</script>

<div class="field">
	{#if field.type !== 'multi' && field.type !== 'allocations'}
		<label for={id}>{field.label}{#if !field.required}<span class="opt">optional</span>{/if}</label>
	{:else}
		<span class="lbl" id="{id}-l">{field.label}{#if !field.required}<span class="opt">optional</span>{/if}</span>
	{/if}

	{#if field.type === 'text'}
		<input {id} type="text" value={value ?? ''} placeholder={field.placeholder} aria-invalid={bad || undefined} oninput={(e) => onchange(e.currentTarget.value)} />
	{:else if field.type === 'longtext'}
		<textarea {id} rows="3" placeholder={field.placeholder} value={typeof value === 'string' ? value : ''} oninput={(e) => onchange(e.currentTarget.value)}></textarea>
	{:else if field.type === 'amount'}
		<span class="amount">
			<input {id} type="text" inputmode="decimal" value={value ?? ''} oninput={(e) => onchange(e.currentTarget.value.replace(/[,\s]/g, ''))} />
			{#if field.unit}<span class="unit">{field.unit}</span>{/if}
		</span>
	{:else if field.type === 'date'}
		<input {id} type="date" value={value ?? ''} oninput={(e) => onchange(e.currentTarget.value)} />
	{:else if field.type === 'datetime'}
		<span class="amount">
			<input {id} type="datetime-local" value={local(value)} oninput={(e) => onchange(e.currentTarget.value ? `${e.currentTarget.value}:00Z` : '')} />
			<span class="unit">UTC</span>
		</span>
	{:else if field.type === 'select'}
		{#if field.options?.length}
			<select {id} value={value ?? ''} onchange={(e) => onchange(e.currentTarget.value)}>
				{#if !field.required || !value}<option value="">{field.required ? 'Choose…' : 'None'}</option>{/if}
				{#each field.options as o (o.value)}<option value={o.value}>{o.label}{o.hint ? ` (${o.hint})` : ''}</option>{/each}
			</select>
		{:else}
			<p class="none">Nothing to choose from yet.</p>
		{/if}
	{:else if field.type === 'multi'}
		<div class="checks" role="group" aria-labelledby="{id}-l">
			{#each field.options ?? [] as o (o.value)}
				<label class="check">
					<input type="checkbox" checked={Array.isArray(value) && value.includes(o.value)} onchange={() => toggle(o.value)} />
					<span>{o.label}{#if o.hint}<span class="muted small"> {o.hint}</span>{/if}</span>
				</label>
			{:else}
				<p class="none">Nothing to choose from yet.</p>
			{/each}
		</div>
	{:else if field.type === 'allocations'}
		<div class="allocs" role="group" aria-labelledby="{id}-l">
			{#each field.lines ?? [] as l (l.origin)}
				{@const v = alloc[l.origin] ?? ''}
				<label class="alloc">
					<span class="at">{l.title}<span class="small muted block">You hold {fmt(l.available)} {l.unit}</span></span>
					<span class="amount">
						<input type="text" inputmode="decimal" value={v} placeholder="0" oninput={(e) => onchange({ ...alloc, [l.origin]: e.currentTarget.value.replace(/[,\s]/g, '') })} />
						<span class="unit">{l.unit}</span>
					</span>
					{#if Number(v) > l.available}
						<span class="over small">More than you hold. Nothing stops you signing this, but the ledger will flag it.</span>
					{/if}
				</label>
			{:else}
				<p class="none">You hold no origin to allocate.</p>
			{/each}
		</div>
	{:else if field.type === 'digest'}
		<textarea {id} rows="4" class="mono" placeholder="Paste the document here" value={pasted} oninput={(e) => seal(e.currentTarget.value)}></textarea>
		{#if value && typeof value === 'object' && 'digest' in value}
			<p class="sealed small">
				<span class="mark ok">✓ hashed in this browser</span>
				<span class="mono">sha-256;{(value as { digest: string }).digest}</span>
			</p>
		{/if}
	{/if}

	{#if bad}<p class="err small">That does not look right. {field.help ?? ''}</p>{:else if field.help}<p class="help small">{field.help}</p>{/if}
</div>

<style>
	.field {
		display: grid;
		gap: 4px;
	}
	label,
	.lbl {
		font-weight: 700;
		font-size: 14px;
	}
	.opt {
		margin-left: 8px;
		font-weight: 400;
		color: var(--muted);
	}
	input[type='text'],
	input[type='date'],
	input[type='datetime-local'],
	select,
	textarea {
		width: 100%;
		min-height: 44px;
		padding: 8px 10px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		background: #fff;
	}
	textarea {
		resize: vertical;
		line-height: 1.35;
	}
	[aria-invalid='true'] {
		border-color: var(--stop);
		box-shadow: inset 0 0 0 1px var(--stop);
	}
	.amount {
		display: flex;
		align-items: stretch;
	}
	.amount input {
		border-radius: var(--r) 0 0 var(--r);
		min-width: 0;
	}
	.unit {
		display: grid;
		place-items: center;
		padding: 0 10px;
		border: 1.5px solid var(--ink);
		border-left: 0;
		border-radius: 0 var(--r) var(--r) 0;
		background: var(--band);
		font-size: 14px;
		font-weight: 600;
		white-space: nowrap;
	}
	.help {
		color: var(--muted);
	}
	.err,
	.over {
		color: var(--stop);
		font-weight: 600;
	}
	.none {
		padding: 8px 10px;
		border: 1.5px dashed var(--hair);
		border-radius: var(--r);
		color: var(--muted);
		font-size: 14px;
	}
	.checks,
	.allocs {
		display: grid;
		gap: 6px;
	}
	.check {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		min-height: 44px;
		padding: 8px 10px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		background: #fff;
		font-weight: 400;
		font-size: 16px;
		cursor: pointer;
	}
	.check input {
		width: 20px;
		height: 20px;
		margin-top: 1px;
		accent-color: var(--ink);
	}
	.alloc {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 150px;
		gap: 4px 10px;
		align-items: center;
		padding: 8px 10px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		background: #fff;
		font-weight: 600;
		font-size: 14px;
	}
	.over {
		grid-column: 1 / -1;
	}
	.block {
		display: block;
		font-weight: 400;
	}
	.sealed {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 10px;
		align-items: center;
		overflow-wrap: anywhere;
	}
</style>
