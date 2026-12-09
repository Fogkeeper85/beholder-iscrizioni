<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { formatDataOra, formatIntervallo } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const VERBI: Record<string, string> = {
		Aperto: 'Apri le iscrizioni',
		Chiuso: 'Chiudi le iscrizioni',
		Concluso: 'Segna come concluso',
		Archiviato: 'Archivia'
	};
</script>

<svelte:head>
	<title>{data.evento.nome} – Amici del Beholder</title>
</svelte:head>

<p class="indietro"><a href={resolve('/organizzatori')}>← Eventi</a></p>
<h1>{data.evento.nome}</h1>

{#if form?.messaggio}
	<div class="messaggio {form.messaggio.startsWith('Evento ora') ? 'ok' : 'errore'}" role="status">
		<p>{form.messaggio}</p>
	</div>
{/if}

<div class="foglio">
	<p><strong>Stato:</strong> {data.evento.stato}</p>
	<p><strong>Quando:</strong> {formatIntervallo(data.evento.dataInizio, data.evento.dataFine)}</p>
	<p><strong>Dove:</strong> {data.evento.luogo || '—'}</p>
	<p>
		<strong>Posti:</strong>
		{data.evento.postiMax} ·
		<strong>Età:</strong> dai {data.evento.etaMinima} anni{#if data.evento.etaMassima !== null}
			ai {data.evento.etaMassima}{/if}, {data.evento.adultiAmmessi
			? 'adulti ammessi'
			: 'solo minorenni'}
	</p>
	<p>
		<strong>Iscrizioni:</strong> dal {formatDataOra(data.evento.aperturaIscrizioni)} al
		{formatDataOra(data.evento.chiusuraIscrizioni)}
	</p>
	<p>
		<strong>Link di iscrizione:</strong>
		<code>/e/{data.evento.slug}</code>
	</p>
	{#if data.evento.descrizione}
		<p><strong>Descrizione:</strong> {data.evento.descrizione}</p>
	{/if}
	{#if data.evento.cosaPortare}
		<p><strong>Cosa portare:</strong> {data.evento.cosaPortare}</p>
	{/if}
	{#if data.evento.telefonoReferente}
		<p><strong>Telefono del referente:</strong> {data.evento.telefonoReferente}</p>
	{/if}
	{#if data.evento.note}
		<p><strong>Note:</strong> {data.evento.note}</p>
	{/if}
	<p class="tenue">Creato da {data.evento.organizzatore || '—'}</p>
	<p>
		<a
			class="pulsante"
			href={resolve('/organizzatori/eventi/[id]/modifica', { id: data.evento.id })}
		>
			Modifica
		</a>
	</p>
</div>

{#if data.passaggi.length > 0}
	<div class="foglio">
		<h2>Cambia stato</h2>
		<div class="azioni">
			{#each data.passaggi as nuovo (nuovo)}
				<form method="POST" action="?/stato" use:enhance>
					<input type="hidden" name="nuovo" value={nuovo} />
					<button type="submit" class={nuovo === 'Archiviato' ? 'pericoloso' : ''}>
						{VERBI[nuovo]}
					</button>
				</form>
			{/each}
		</div>
		<p class="tenue">
			Le iscrizioni sono accettate solo con stato "Aperto", tra apertura e chiusura. Archiviare
			spetta all'amministratore.
		</p>
	</div>
{/if}

<style>
	.azioni {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 0.75rem;
	}
</style>
