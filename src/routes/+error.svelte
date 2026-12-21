<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	/*
	 * Rete di sicurezza: quando quello che si cerca non c'è le pagine rimandano altrove con un
	 * avviso (#lib/rimandi.ts), quindi qui arrivano solo i problemi veri (elenchi SharePoint che
	 * non rispondono, troppi link non validi, errori imprevisti). Niente numeri di errore: una
	 * frase e la strada per tornare.
	 */
	const organizzatore = $derived(Boolean(page.data.organizzatore));

	/**
	 * 429 (troppi link non validi) e 503 (elenchi che non rispondono) hanno un messaggio scritto
	 * dall'app; per il resto SvelteKit mette testi tecnici in inglese, quindi una frase generica.
	 */
	const messaggio = $derived(
		(page.status === 429 || page.status === 503) && page.error?.message
			? page.error.message
			: 'Qualcosa non ha funzionato: riprova tra poco. Se succede ancora scrivi a info@amicidelbeholder.it.'
	);
</script>

<svelte:head>
	<title>Qualcosa non va – Amici del Beholder</title>
</svelte:head>

<h1>Qualcosa non va</h1>

<div class="messaggio errore" role="alert"><p>{messaggio}</p></div>

<div class="foglio">
	{#if organizzatore}
		<a class="pulsante" href={resolve('/organizzatori')}>Torna agli eventi</a>
	{:else}
		<a class="pulsante" href={resolve('/')}>Vai agli eventi</a>
	{/if}
</div>
