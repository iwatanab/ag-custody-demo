<script lang="ts">
	// A record type, named twice: the word this trade uses, and the exact NSID.
	// Custom types are marked, so nobody mistakes them for a published standard.
	import { isCustom } from '#lib/shared/nsid.ts';
	import { TYPES } from '#lib/shared/terms.ts';

	let { nsid, term, compact = false }: { nsid: string; term?: string; compact?: boolean } = $props();
	const label = $derived(term ?? TYPES[nsid]?.term ?? '');
	// An NSID may wrap after a dot, never inside a name.
	const parts = $derived(nsid.split('.'));
</script>

<span class="tag" class:compact title={TYPES[nsid]?.gloss ?? nsid}>
	{#if label}<span class="term">{label}</span>{/if}
	<span class="mono nsid">{#each parts as part, i (i)}{part}{#if i < parts.length - 1}.<wbr />{/if}{/each}</span>
	{#if isCustom(nsid)}<span class="custom">custom</span>{/if}
</span>

<style>
	.tag {
		display: inline-flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 2px 8px;
		min-width: 0;
	}
	.term {
		font-weight: 700;
	}
	.nsid {
		color: var(--muted);
	}
	.custom {
		white-space: nowrap;
		font-size: 13px;
		font-weight: 700;
		padding: 0 6px;
		border: 1.5px dashed var(--ink);
		border-radius: 3px;
	}
	.compact .term {
		font-weight: 600;
	}
</style>
