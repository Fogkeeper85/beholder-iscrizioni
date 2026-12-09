<script lang="ts">
	/**
	 * Dopo l'invio del modulo (F2.2): spiega che cosa succede adesso. Nell'indirizzo c'è solo la
	 * lettera del percorso, nessun dato della persona.
	 */
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const percorso = $derived(page.url.searchParams.get('percorso'));
	const genitore = $derived(percorso !== 'D');
</script>

<svelte:head>
	<title>Iscrizione inviata – Amici del Beholder</title>
</svelte:head>

<h1>Quasi fatto: ora controlla la posta</h1>

<div class="foglio">
	{#if percorso === 'B'}
		<p>
			Abbiamo mandato al tuo genitore un'email con il link per autorizzare la tua iscrizione.
			<strong>Avvisalo tu</strong>, così la cerca e non la lascia nello spam.
		</p>
	{:else if genitore}
		<p>Ti abbiamo mandato un'email con il link per confermare l'iscrizione.</p>
	{:else}
		<p>Ti abbiamo mandato un'email con il link per confermare la tua iscrizione.</p>
	{/if}
	<p>
		<strong>L'iscrizione vale solo dopo la conferma dal link</strong>, entro {data.giorni} giorni: i posti
		si assegnano in ordine di conferma.
	</p>
	<p>
		L'email arriva da info@amicidelbeholder.it. Se non la trovi entro qualche minuto guarda nella
		cartella spam o promozioni; se non c'è nemmeno lì scrivi a info@amicidelbeholder.it.
	</p>
	<p>
		<a href={resolve('/e/[slug]', { slug: page.params.slug ?? '' })}>Iscrivi un'altra persona</a>
	</p>
</div>
