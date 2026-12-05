<script lang="ts">
	// The exact record, as JSON. AT-URIs and DIDs inside it are links.
	let { value, onopen }: { value: unknown; onopen?: (v: string) => void } = $props();

	type Part = { text: string; link?: string; cls?: string };

	const parts = $derived.by(() => {
		const text = JSON.stringify(value, null, 2) ?? '';
		const out: Part[] = [];
		const re = /"((?:[^"\\]|\\.)*)"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?/g;
		let last = 0;
		for (let m = re.exec(text); m; m = re.exec(text)) {
			if (m.index > last) out.push({ text: text.slice(last, m.index) });
			if (m[1] !== undefined) {
				if (m[2]) {
					out.push({ text: `"${m[1]}"`, cls: 'key' });
					out.push({ text: m[2] });
				} else if (onopen && (/^at:\/\/[^/]+\/[^/]+\/[^/]+$/.test(m[1]) || /^did:[a-z]+:/.test(m[1]))) {
					out.push({ text: '"' });
					out.push({ text: m[1], link: m[1] });
					out.push({ text: '"' });
				} else {
					out.push({ text: `"${m[1]}"`, cls: 'str' });
				}
			} else {
				out.push({ text: m[0], cls: 'lit' });
			}
			last = re.lastIndex;
		}
		if (last < text.length) out.push({ text: text.slice(last) });
		return out;
	});
</script>

<pre class="json mono scroll">{#each parts as p, i (i)}{#if p.link}<button class="lnk mono" onclick={() => onopen?.(p.link!)}>{p.text}</button>{:else}<span class={p.cls}>{p.text}</span>{/if}{/each}</pre>

<style>
	.json {
		margin: 0;
		padding: 12px;
		background: var(--ink);
		color: #e7ede6;
		border-radius: var(--r);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		line-height: 1.5;
		max-height: 100%;
	}
	.key {
		color: #9fc3b4;
	}
	.str {
		color: #f4dc9a;
	}
	.lit {
		color: #f0a58f;
	}
	.lnk {
		border: 0;
		background: none;
		padding: 0;
		color: #a9c4ff;
		text-decoration: underline;
		cursor: pointer;
		overflow-wrap: anywhere;
		text-align: left;
	}
</style>
