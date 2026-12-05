<script lang="ts">
	// An identifier: a DID, an AT-URI or a CID. Shortened for reading, whole on
	// hover, and a link when the caller can open it.
	let {
		value,
		kind,
		onopen,
		full = false
	}: { value: string; kind?: 'did' | 'uri' | 'cid'; onopen?: (value: string) => void; full?: boolean } = $props();

	const k = $derived(kind ?? (value.startsWith('did:') ? 'did' : value.startsWith('at://') ? 'uri' : 'cid'));
	const short = $derived.by(() => {
		if (full) return value;
		if (k === 'did') return value.length > 20 ? `${value.slice(0, 12)}…${value.slice(-4)}` : value;
		if (k === 'cid') return value.length > 16 ? `${value.slice(0, 7)}…${value.slice(-5)}` : value;
		const m = /^at:\/\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(value);
		if (!m) return value;
		return `at://…${m[1].slice(-4)}/${m[2].split('.').slice(-2).join('.')}/${m[3]}`;
	});
	let copied = $state(false);
	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			copied = true;
			setTimeout(() => (copied = false), 1200);
		} catch {
			// Clipboard is not available in this context.
		}
	}
</script>

{#if onopen}
	<button class="id mono link" title={value} onclick={() => onopen(value)}>{short}</button>
{:else}
	<button class="id mono" title={copied ? 'Copied' : `${value} (select to copy)`} onclick={copy}>{copied ? 'copied' : short}</button>
{/if}

<style>
	.id {
		border: 0;
		background: none;
		padding: 0 2px;
		margin: 0 -2px;
		cursor: pointer;
		border-radius: 3px;
		color: var(--muted);
		text-align: left;
		overflow-wrap: anywhere;
	}
	.id:hover {
		background: var(--band);
	}
	.link {
		color: var(--id);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 2px;
	}
</style>
