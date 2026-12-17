<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatDataOra } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/**
	 * Azione in corso: il pulsante resta disattivato finché non arriva la risposta, così un
	 * doppio clic non lancia un secondo giro che nasconde l'esito del primo.
	 */
	let inCorso = $state<'verifica' | 'giro' | null>(null);

	function inviaUnaVolta(azione: 'verifica' | 'giro') {
		return () => {
			inCorso = azione;
			return async ({ update }: { update: () => Promise<void> }) => {
				await update();
				inCorso = null;
			};
		};
	}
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
	<h2>Segreto dell'app in Entra</h2>
	{#if data.segreto.livello === 'non impostata'}
		<div class="messaggio errore">
			<p>
				La data di scadenza del segreto non è impostata: aggiungi nel file <code>app.env</code> del
				NAS la riga <code>ENTRA_SEGRETO_SCADENZA=AAAA-MM-GG</code> con la data che mostra Entra, poi Arresta
				→ Crea.
			</p>
		</div>
	{:else if data.segreto.livello === 'non valida'}
		<div class="messaggio errore">
			<p>
				La data in <code>ENTRA_SEGRETO_SCADENZA</code> non è valida: va scritta AAAA-MM-GG, per esempio
				2028-12-08.
			</p>
		</div>
	{:else if data.segreto.livello === 'lontana'}
		<p class="messaggio ok">
			Il segreto {data.segreto.quando}. Da {data.segreto.soglia} giorni prima questa pagina lo segnala
			e arriva un avviso a info@.
		</p>
	{:else}
		<div class="messaggio errore">
			<p>Il segreto {data.segreto.quando}: va rinnovato.</p>
			<ol>
				<li>
					Entra → Registrazioni app → Iscrizioni Beholder → Certificati e segreti → nuovo segreto
					client.
				</li>
				<li>
					Nel file <code>app.env</code> del NAS: il segreto nuovo in
					<code>ENTRA_CLIENT_SECRET</code>
					e la sua scadenza in <code>ENTRA_SEGRETO_SCADENZA</code>.
				</li>
				<li>Container Manager → progetto beholder → Arresta → Crea.</li>
				<li>Il segreto vecchio si cancella in Entra solo dopo aver visto l'app funzionare.</li>
			</ol>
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
	<form method="POST" action="?/verifica" use:enhance={inviaUnaVolta('verifica')}>
		<button type="submit" class="secondario" disabled={inCorso !== null}>
			{inCorso === 'verifica' ? 'Verifica in corso…' : 'Ripeti la verifica'}
		</button>
	</form>
</div>

<div class="foglio">
	<h2>Pianificatore</h2>
	<p class="tenue">
		Ogni giorno alle 9: promemoria, scadenze, chiusura degli eventi e cancellazione dei dati 30
		giorni dopo la fine. Prossimo giro: {formatDataOra(data.prossimoGiro)}.
	</p>
	{#if form?.giroFatto}
		<p class="messaggio ok">Giro eseguito adesso.</p>
	{/if}
	{#if !data.giro}
		<p class="tenue">Nessun giro dall'ultimo avvio dell'app.</p>
	{:else}
		<p>Ultimo giro: {formatDataOra(data.giro.quando)}.</p>
		<ul>
			<li>{data.giro.promemoria} promemoria inviati, {data.giro.scadute} iscrizioni scadute</li>
			<li>{data.giro.chiusi} eventi chiusi, {data.giro.conclusi} conclusi</li>
			<li>
				{data.giro.archiviati} eventi archiviati ({data.giro.righeCancellate} righe e
				{data.giro.emailCancellate} email cancellate)
			</li>
		</ul>
		{#if data.giro.errori.length > 0}
			<div class="messaggio errore">
				<p>Problemi:</p>
				<ul>
					{#each data.giro.errori as problema, i (i)}
						<li>{problema}</li>
					{/each}
				</ul>
			</div>
		{/if}
	{/if}
	<form method="POST" action="?/giro" use:enhance={inviaUnaVolta('giro')}>
		<button type="submit" class="secondario" disabled={inCorso !== null}>
			{inCorso === 'giro' ? 'Giro in corso…' : 'Esegui adesso un giro'}
		</button>
	</form>
</div>
