<script lang="ts">
	// One button per account, grouped by user type. Each launches that party's own app.
	import type { CastMember, RoleId } from '#lib/shared/types.ts';
	import type { Net } from '#lib/client/net.svelte.ts';
	import { ROLES } from '#lib/shared/actions.ts';

	let { net, docked, onlaunch }: { net: Net; docked: string[]; onlaunch: (key: string) => void } = $props();

	const groups = $derived.by(() => {
		const out: { role: RoleId; members: CastMember[] }[] = [];
		for (const c of net.storyline?.cast ?? []) {
			const g = out.find((x) => x.role === c.role);
			if (g) g.members.push(c);
			else out.push({ role: c.role, members: [c] });
		}
		return out;
	});
	const waiting = $derived.by(() => {
		const m = new Map<string, number>();
		for (const t of net.tasks) if (t.kind === 'waiting') m.set(t.did, (m.get(t.did) ?? 0) + 1);
		return m;
	});
	const ready = $derived(net.storyline?.cast.some((c) => c.session) ?? false);
</script>

<nav class="dock" aria-label="Launch an app">
	<span class="lead">Apps</span>
	{#if !ready}
		<p class="hint">
			{#if net.network?.canSign}
				No demo account is open yet. Create the cast from the Storyline tab, then launch each party's app from here.
			{:else}
				Apps need the demo accounts. This server cannot open them{net.network?.readOnly ? ' because the showing is read-only' : ': DEMO_PASSWORD is not set'}.
			{/if}
		</p>
	{:else}
		<div class="groups scroll">
			{#each groups as g (g.role)}
				{#each g.members as c (c.key)}
					{@const n = c.did ? (waiting.get(c.did) ?? 0) : 0}
					{@const open = docked.includes(c.key) || (net.presence[c.key] ?? 0) > 0}
					<button
						class="app"
						class:open
						disabled={!c.session}
						onclick={() => onlaunch(c.key)}
						title={c.session ? `${c.about}. ${open ? 'Open.' : 'Launch the app.'}${n ? ` ${n} waiting.` : ''}` : 'This account is not created yet'}
					>
						<span class="txt">
							<span class="role">{ROLES[g.role].short ?? ROLES[g.role].label}</span>
							<span class="nm">{c.prefix}</span>
						</span>
						{#if n}<span class="badge" aria-label="{n} waiting">{n}</span>{/if}
						{#if open}<span class="on" aria-label="open"></span>{/if}
					</button>
				{/each}
			{/each}
		</div>
	{/if}
</nav>

<style>
	.dock {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 6px 14px;
		background: var(--ink);
		color: var(--paper);
		min-height: 58px;
	}
	.lead {
		font-weight: 800;
		font-size: 18px;
	}
	.hint {
		font-size: 14px;
		color: #cdd8d0;
	}
	.groups {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
		min-width: 0;
	}
	.app {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-height: 44px;
		padding: 3px 9px;
		border: 1.5px solid var(--paper);
		border-radius: var(--r);
		background: transparent;
		color: var(--paper);
		text-align: left;
		white-space: nowrap;
		cursor: pointer;
	}
	.txt {
		display: grid;
		line-height: 1.15;
	}
	.role {
		font-size: 13px;
		color: #b9c7be;
	}
	.nm {
		font-weight: 700;
		font-size: 14px;
	}
	.app:hover:not(:disabled) {
		background: var(--paper);
		color: var(--ink);
	}
	.app:hover:not(:disabled) .role,
	.app.open .role {
		color: inherit;
	}
	.app.open {
		background: var(--signal);
		color: var(--ink);
		border-color: var(--signal);
	}
	.app:disabled {
		border-style: dashed;
		border-color: #6f8078;
		color: #8fa097;
		cursor: not-allowed;
	}
	.badge {
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border-radius: 999px;
		background: var(--signal);
		color: var(--ink);
		font-size: 13px;
		font-weight: 800;
		display: grid;
		place-items: center;
	}
	.app.open .badge {
		background: var(--ink);
		color: var(--signal);
	}
	.on {
		width: 12px;
		height: 10px;
		border: 2px solid currentColor;
		border-top-width: 4px;
		border-radius: 2px;
	}
</style>
