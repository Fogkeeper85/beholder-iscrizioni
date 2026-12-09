<script lang="ts">
	import { resolve } from '$app/paths';
	import ModuloEvento from '#lib/components/ModuloEvento.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Nuovo evento – Amici del Beholder</title>
</svelte:head>

<p class="indietro"><a href={resolve('/organizzatori')}>← Eventi</a></p>
<h1>Nuovo evento</h1>

<div class="foglio">
	{#if form?.errori}
		<div class="messaggio errore" role="alert"><p>Controlla i campi segnati in rosso.</p></div>
	{/if}
	<ModuloEvento
		valori={form?.valori ?? data.valori}
		errori={form?.errori ?? data.errori}
		invio="Crea l'evento"
	/>
	<p class="tenue">L'evento nasce in bozza: le iscrizioni si aprono dalla sua pagina.</p>
</div>
