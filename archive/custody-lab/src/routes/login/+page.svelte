<script lang="ts">
	// The gate. A deployed copy can write to the network, so it asks for a code first.
	import { page } from '$app/state';
	import { api } from '#lib/client/api.ts';

	let code = $state('');
	let error = $state('');
	let busy = $state(false);

	async function enter(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = '';
		try {
			await api.login(code);
			const next = page.url.searchParams.get('next') ?? '/';
			location.href = next.startsWith('/') && !next.startsWith('//') ? next : '/';
		} catch (err) {
			error = (err as Error).message;
			busy = false;
		}
	}
</script>

<svelte:head><title>Custody Lab: access code</title></svelte:head>

<main>
	<form onsubmit={enter}>
		<h1>Custody Lab</h1>
		<p>This demo can sign records on a live network, so it asks for an access code. Whoever invited you has it.</p>
		<label for="code">Access code</label>
		<input id="code" type="password" autocomplete="current-password" bind:value={code} required />
		{#if error}<p class="notice stop" role="alert">{error}</p>{/if}
		<button class="btn primary" disabled={busy || !code}>{busy ? 'Checking…' : 'Enter'}</button>
	</form>
</main>

<style>
	main {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 24px;
	}
	form {
		width: min(420px, 100%);
		display: grid;
		gap: 12px;
		padding: 28px;
		background: var(--paper);
		border: 2px solid var(--ink);
		border-radius: var(--r);
		box-shadow: 0 6px 0 var(--ink);
	}
	h1 {
		font-size: 28px;
		font-weight: 900;
		letter-spacing: -0.02em;
	}
	label {
		font-weight: 700;
	}
	input {
		min-height: 44px;
		padding: 0 12px;
		border: 1.5px solid var(--ink);
		border-radius: var(--r);
		font-family: var(--mono);
	}
</style>
