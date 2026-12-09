<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ModuloEvento from '#lib/components/ModuloEvento.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Modifica: {data.nome} – Amici del Beholder</title>
</svelte:head>

<p class="indietro">
	<a href={resolve('/organizzatori/eventi/[id]', { id: page.params.id ?? '' })}>← {data.nome}</a>
</p>
<h1>Modifica l'evento</h1>

<div class="foglio">
	{#if form?.errori}
		<div class="messaggio errore" role="alert"><p>Controlla i campi segnati in rosso.</p></div>
	{/if}
	<ModuloEvento
		valori={form?.valori ?? data.valori}
		errori={form?.errori ?? data.errori}
		invio="Salva le modifiche"
	/>
</div>
