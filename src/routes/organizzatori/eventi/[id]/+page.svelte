<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { fasciaEta, formatDataOra, formatIntervallo } from '#lib/format.ts';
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
	<div class="messaggio {form.ok ? 'ok' : 'errore'}" role="status">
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
		<strong>Età:</strong>
		{fasciaEta(data.evento.etaMinima, data.evento.etaMassima)}, {data.evento.adultiAmmessi
			? 'adulti ammessi'
			: 'solo minorenni'}
	</p>
	<p>
		<strong>Iscrizioni:</strong> dal {formatDataOra(data.evento.aperturaIscrizioni)} al
		{formatDataOra(data.evento.chiusuraIscrizioni)}
	</p>
	<p class="link">
		<strong>Link di iscrizione:</strong>
		<!-- Indirizzo completo da diffondere (la facciata, F2.7): non è una pagina interna. -->
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a href={data.link} data-sveltekit-reload>{data.link}</a>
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

<div class="foglio iscrizioni">
	<h2>Iscrizioni</h2>
	<p>
		<strong>{data.contatori.occupati}</strong>
		{data.contatori.occupati === 1 ? 'posto occupato' : 'posti occupati'} su {data.evento.postiMax} ·
		{data.contatori.listaAttesa} in lista d'attesa · {data.contatori.inAttesa} da confermare{data
			.contatori.daVerificare
			? ` · ${data.contatori.daVerificare} da verificare`
			: ''}
	</p>
	<p>
		<a
			class="pulsante"
			href={resolve('/organizzatori/eventi/[id]/iscrizioni', { id: data.evento.id })}
		>
			Apri il registro
		</a>
		<a
			class="pulsante"
			href={resolve('/organizzatori/eventi/[id]/presenze', { id: data.evento.id })}
		>
			Presenze
		</a>
		<a class="pulsante" href={resolve('/organizzatori/eventi/[id]/tavoli', { id: data.evento.id })}>
			Tavoli
		</a>
	</p>
</div>

<div class="foglio qr">
	<h2>QR code per il volantino</h2>
	<img
		src={resolve('/organizzatori/eventi/[id]/qr.svg', { id: data.evento.id })}
		alt="QR code del link di iscrizione a questo evento"
		width="200"
		height="200"
	/>
	<p>
		Porta dritto al modulo di questo evento. Le iscrizioni funzionano solo quando l'evento è in
		stato "Aperto". Se cambi l'indirizzo della pagina, scarica di nuovo il QR.
	</p>
	<p class="azioni">
		<a
			class="pulsante"
			href={resolve('/organizzatori/eventi/[id]/qr.png', { id: data.evento.id })}
			download="qr-{data.evento.slug}.png"
		>
			Scarica il QR (PNG)
		</a>
		<a
			class="pulsante"
			href={resolve('/organizzatori/eventi/[id]/qr.svg', { id: data.evento.id })}
			download="qr-{data.evento.slug}.svg"
		>
			Scarica il QR (SVG)
		</a>
	</p>
	<p class="tenue">Il PNG va bene per stampare e inviare; l'SVG resta nitido a ogni dimensione.</p>
</div>

{#if data.passaggi.length > 0}
	{@const admin = data.organizzatore.ruolo === 'Amministratore'}
	{@const semplici = data.passaggi.filter((nuovo) => nuovo !== 'Archiviato')}
	<div class="foglio">
		<h2>Cambia stato</h2>
		{#if semplici.length > 0}
			<div class="azioni">
				{#each semplici as nuovo (nuovo)}
					<form method="POST" action="?/stato" use:enhance>
						<input type="hidden" name="nuovo" value={nuovo} />
						<button type="submit">{VERBI[nuovo]}</button>
					</form>
				{/each}
			</div>
			<p class="tenue">
				Le iscrizioni sono accettate solo con stato "Aperto", tra apertura e chiusura.
			</p>
		{/if}
		{#if data.passaggi.includes('Archiviato')}
			{#if admin}
				<form method="POST" action="?/stato" class="colonna archivia" use:enhance>
					<input type="hidden" name="nuovo" value="Archiviato" />
					<p>
						Archiviare cancella subito, per sempre, tutte le iscrizioni di questo evento e le email
						inviate da info@; l'evento resta tra gli archiviati. Se non lo fai, succede da solo 30
						giorni dopo la fine.
					</p>
					<label class="sicuro">
						<input type="checkbox" name="sicuro" value="si" required />
						Sì, cancella adesso i dati di questo evento
					</label>
					<p><button type="submit" class="pericoloso">Archivia e cancella i dati</button></p>
				</form>
			{:else}
				<p class="tenue">
					Archiviare, cioè cancellare subito i dati dell'evento, spetta all'amministratore. Se non
					lo fa, i dati si cancellano da soli 30 giorni dopo la fine.
				</p>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.link a {
		overflow-wrap: anywhere;
	}

	.qr img {
		display: block;
		width: 12.5rem;
		height: auto;
		margin: 0 0 1rem;
		border: 2px solid var(--bordo);
		border-radius: 0.25rem;
		background: #fff;
	}

	/* Casella piccola accanto al testo (gli input sono larghi al 100% in app.css) */
	.sicuro {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		min-height: 2.75rem;
		font-weight: 600;
	}

	.sicuro input {
		flex: none;
		width: 1.25rem;
		height: 1.25rem;
		min-height: 0;
		margin: 0;
		padding: 0;
	}

	.azioni {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 0.75rem;
	}
</style>
