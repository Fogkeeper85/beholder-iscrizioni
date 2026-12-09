<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const avvio = $derived(
		`${resolve('/accesso/microsoft/avvia')}?dopo=${encodeURIComponent(data.dopo)}`
	);
</script>

<svelte:head>
	<title>Accesso – Amici del Beholder</title>
</svelte:head>

<h1>Accesso degli organizzatori</h1>

<div class="foglio">
	{#if data.errore}
		<div class="messaggio errore" role="alert"><p>{data.errore}</p></div>
	{/if}
	<p>
		Entra con l'account Microsoft degli Amici del Beholder (quello che finisce con
		<strong>@amicidelbeholder.it</strong>). Le famiglie non devono accedere: si iscrivono dal link
		dell'evento.
	</p>
	{#if data.configurato}
		<!-- Link e non modulo: il server risponde con un salto a Microsoft e la CSP form-action
		     bloccherebbe il salto dopo l'invio di un modulo. L'indirizzo viene da resolve(). -->
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a class="pulsante" href={avvio} data-sveltekit-reload>Entra con Microsoft</a>
	{:else}
		<div class="messaggio errore">
			<p>L'accesso con Microsoft non è configurato su questo server.</p>
		</div>
	{/if}
</div>
