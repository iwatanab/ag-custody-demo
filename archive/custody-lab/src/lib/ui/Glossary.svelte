<script lang="ts">
	// The official terms used on screen, each with a short meaning and its source.
	import { GLOSSARY } from '#lib/shared/terms.ts';

	let { open = $bindable(false) }: { open?: boolean } = $props();
	let dialog: HTMLDialogElement | undefined = $state();
	let q = $state('');

	$effect(() => {
		if (open && dialog && !dialog.open) dialog.showModal();
		if (!open && dialog?.open) dialog.close();
	});
	const groups = $derived.by(() => {
		const n = q.trim().toLowerCase();
		const list = n ? GLOSSARY.filter((g) => g.term.toLowerCase().includes(n) || g.meaning.toLowerCase().includes(n)) : GLOSSARY;
		const out: { group: string; items: typeof GLOSSARY }[] = [];
		for (const g of list) {
			const x = out.find((o) => o.group === g.group);
			if (x) x.items.push(g);
			else out.push({ group: g.group, items: [g] });
		}
		return out;
	});
</script>

<dialog bind:this={dialog} onclose={() => (open = false)} aria-labelledby="gl-title">
	<header>
		<h2 id="gl-title">Glossary</h2>
		<input type="search" placeholder="Find a term" bind:value={q} aria-label="Find a term" />
		<button class="btn slim" onclick={() => (open = false)}>Close</button>
	</header>
	<div class="body scroll">
		<p class="small muted">Labels in this app use the official term wherever one exists. Meanings are short paraphrases; follow the source for the exact wording.</p>
		{#each groups as g (g.group)}
			<h3>{g.group}</h3>
			<dl>
				{#each g.items as t (t.term)}
					<dt>{t.term}</dt>
					<dd>
						{t.meaning}
						{#if t.source.startsWith('http')}<a href={t.source} target="_blank" rel="noreferrer" class="small">source</a>{:else}<span class="small mono muted">{t.source}</span>{/if}
					</dd>
				{/each}
			</dl>
		{:else}
			<p class="muted">No term matches “{q}”.</p>
		{/each}
	</div>
</dialog>

<style>
	dialog {
		width: min(760px, 94vw);
		max-height: 86vh;
		padding: 0;
		border: 2px solid var(--ink);
		border-radius: var(--r);
		background: var(--paper);
		color: var(--ink);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	dialog::backdrop {
		background: rgba(29, 43, 42, 0.55);
	}
	header {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 12px 16px;
		border-bottom: 2px solid var(--ink);
	}
	input {
		flex: 1;
		min-height: 36px;
		padding: 0 10px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
	}
	.body {
		padding: 12px 16px 24px;
		display: grid;
		gap: 10px;
	}
	dl {
		display: grid;
		grid-template-columns: minmax(140px, 220px) 1fr;
		gap: 6px 16px;
		margin: 0;
	}
	dt {
		font-weight: 700;
	}
	dd {
		margin: 0;
	}
	dd a,
	dd span {
		margin-left: 6px;
	}
	@media (max-width: 560px) {
		dl {
			grid-template-columns: 1fr;
		}
	}
</style>
