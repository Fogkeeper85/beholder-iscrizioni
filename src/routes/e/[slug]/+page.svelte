<script lang="ts">
	import { formatDataOra, formatIntervallo } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.evento.nome} – Amici del Beholder</title>
</svelte:head>

<h1>{data.evento.nome}</h1>

<div class="foglio">
	<p><strong>Quando:</strong> {formatIntervallo(data.evento.dataInizio, data.evento.dataFine)}</p>
	{#if data.evento.luogo}<p><strong>Dove:</strong> {data.evento.luogo}</p>{/if}
	{#if data.evento.descrizione}<p>{data.evento.descrizione}</p>{/if}
	<p>
		<strong>Per chi:</strong> dai {data.evento.etaMinima} anni{#if data.evento.etaMassima !== null}
			ai {data.evento.etaMassima}{/if}{data.evento.adultiAmmessi
			? ', aperto anche agli adulti'
			: ', solo minorenni'}. {data.evento.postiMax} posti, in ordine di conferma.
	</p>
	{#if data.aperto}
		<p>
			<strong>Iscrizioni aperte</strong> fino al {formatDataOra(data.evento.chiusuraIscrizioni)}.
		</p>
		<p class="tenue">Il modulo di iscrizione arriva con la prossima versione dell'app.</p>
	{:else}
		<p class="messaggio errore">Le iscrizioni a questo evento non sono aperte.</p>
	{/if}
</div>
