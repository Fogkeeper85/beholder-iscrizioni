<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatDataOra } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const problemi = $derived(
		data.verifica
			? Object.keys(data.verifica.mancanti).length +
					Object.keys(data.verifica.scelteMancanti).length +
					Object.keys(data.verifica.errori).length
			: 0
	);
</script>

<svelte:head>
	<title>Stato – Amici del Beholder</title>
</svelte:head>

<h1>Stato dell'app</h1>

<div class="foglio">
	<h2>Versione</h2>
	<p>Versione installata: <strong>{data.versione}</strong></p>
</div>

<div class="foglio">
	<h2>Configurazione del tenant</h2>
	{#if data.mancanti.length === 0}
		<p class="messaggio ok">Tutte le variabili del tenant sono impostate.</p>
	{:else}
		<div class="messaggio errore">
			<p>Variabili non impostate nel <code>.env</code> del NAS: {data.mancanti.join(', ')}.</p>
		</div>
	{/if}
</div>

<div class="foglio">
	<h2>Colonne degli elenchi SharePoint</h2>
	{#if form?.verificata}
		<p class="messaggio ok">Verifica ripetuta adesso.</p>
	{/if}
	{#if !data.verifica}
		<p class="tenue">
			Nessuna verifica fatta: il tenant non è configurato o l'app è appena partita.
		</p>
	{:else if problemi === 0}
		<p class="messaggio ok">
			Tutte le colonne e le scelte ci sono (verifica del {formatDataOra(data.verifica.quando)}).
		</p>
	{:else}
		<div class="messaggio errore">
			<p>Verifica del {formatDataOra(data.verifica.quando)}:</p>
			<ul>
				{#each Object.entries(data.verifica.mancanti) as [elenco, colonne] (elenco)}
					<li>In <strong>{elenco}</strong> mancano: {colonne.join(', ')}</li>
				{/each}
				{#each Object.entries(data.verifica.scelteMancanti) as [elenco, perColonna] (elenco)}
					{#each Object.entries(perColonna) as [colonna, valori] (colonna)}
						<li>
							In <strong>{elenco}</strong> la colonna a scelta <strong>{colonna}</strong> non ha i
							valori: {valori.map((v) => `«${v}»`).join(', ')}
						</li>
					{/each}
				{/each}
				{#each Object.entries(data.verifica.errori) as [elenco, motivo] (elenco)}
					<li>Elenco <strong>{elenco}</strong> non raggiungibile: {motivo}</li>
				{/each}
			</ul>
		</div>
	{/if}
	<form method="POST" action="?/verifica" use:enhance>
		<button type="submit" class="secondario">Ripeti la verifica</button>
	</form>
</div>
