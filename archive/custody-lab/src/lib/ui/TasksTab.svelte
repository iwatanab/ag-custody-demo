<script lang="ts">
	// Who can act next, worked out from the records. It guides free play and a presenter alike.
	import type { Net } from '#lib/client/net.svelte.ts';
	import { ACTION_BY_ID, ROLES } from '#lib/shared/actions.ts';
	import type { Task } from '#lib/shared/tasks.ts';

	let { net, onlaunch, onopen }: { net: Net; onlaunch: (key: string) => void; onopen: (v: string) => void } = $props();

	const order = { waiting: 0, blocked: 1, available: 2 } as const;
	const groups = $derived.by(() => {
		const by = new Map<string, Task[]>();
		for (const t of net.tasks) {
			const list = by.get(t.did);
			if (list) list.push(t);
			else by.set(t.did, [t]);
		}
		return [...by.entries()]
			.map(([did, tasks]) => ({ account: net.account(did), tasks: tasks.sort((a, b) => order[a.kind] - order[b.kind]) }))
			.filter((g) => g.account)
			.sort((a, b) => order[a.tasks[0].kind] - order[b.tasks[0].kind] || a.account!.handle.localeCompare(b.account!.handle));
	});
	const waiting = $derived(net.tasks.filter((t) => t.kind === 'waiting').length);
</script>

<div class="tasks scroll">
	<p class="lead">
		{#if !net.accounts.some((a) => a.key)}
			The demo accounts do not exist yet. Create them from the Storyline tab.
		{:else if waiting}
			{waiting} thing{waiting === 1 ? ' is' : 's are'} holding someone else up. Open the app of the party named and act as them.
		{:else}
			Nobody is held up by anyone else. Parties who hold something can still move it or claim it.
		{/if}
	</p>
	{#each groups as g (g.account!.did)}
		{@const a = g.account!}
		<section>
			<header>
				<button class="who" onclick={() => onopen(a.did)}>{a.handle.split('.')[0]}</button>
				{#if a.role}<span class="muted small">{ROLES[a.role].label}</span>{/if}
				{#if a.key && a.session}
					<button class="btn slim" onclick={() => onlaunch(a.key!)}>Open app</button>
				{/if}
			</header>
			<ul>
				{#each g.tasks as t (t.id)}
					<li class={t.kind}>
						<span class="mark {t.kind === 'waiting' ? 'warn' : t.kind === 'blocked' ? 'stop' : 'idle'}">
							{t.kind === 'waiting' ? '● waiting on them' : t.kind === 'blocked' ? '! blocked' : '○ can do'}
						</span>
						<span class="title">
							{#if t.subject}<button class="lnk" onclick={() => onopen(t.subject!)}>{t.title}</button>{:else}{t.title}{/if}
						</span>
						<span class="why">{t.why}</span>
						{#if t.offers.length}
							<span class="acts small muted">In their app: {t.offers.map((o) => ACTION_BY_ID.get(o.actionId)?.label).join(' or ')}</span>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.tasks {
		height: 100%;
		padding: 12px 16px 28px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.lead {
		font-size: 16px;
	}
	section {
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
	}
	header {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 8px 6px 14px;
		border-bottom: 1.5px solid var(--ink);
		min-height: 48px;
	}
	header .btn {
		margin-left: auto;
	}
	.who {
		border: 0;
		background: none;
		padding: 0;
		font-size: 18px;
		font-weight: 800;
		cursor: pointer;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 2px 12px;
		padding: 10px 14px;
		border-bottom: 1px solid var(--hair);
		align-items: baseline;
	}
	li:last-child {
		border-bottom: 0;
	}
	.title {
		font-weight: 700;
	}
	.why,
	.acts {
		grid-column: 2;
		font-size: 14px;
	}
	.lnk {
		border: 0;
		background: none;
		padding: 0;
		font-weight: 700;
		text-align: left;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 2px;
	}
</style>
