<script lang="ts">
	/**
	 * Modulo di creazione e modifica di un evento (F1.4). I valori arrivano dal server
	 * (vuoti per un evento nuovo, oppure quelli già salvati o reinviati con errori).
	 */
	import type { ErroriModulo, ModuloEvento } from '#lib/server/eventi/eventi.ts';

	interface Props {
		valori: ModuloEvento;
		errori: ErroriModulo;
		/** Testo del pulsante di invio. */
		invio: string;
	}

	let { valori, errori, invio }: Props = $props();
</script>

<form method="POST" class="colonna">
	<label>
		Nome dell'evento
		<input
			name="nome"
			value={valori.nome}
			required
			maxlength="120"
			aria-invalid={Boolean(errori.nome)}
		/>
		{#if errori.nome}<span class="errore-campo">{errori.nome}</span>{/if}
	</label>

	<label>
		Indirizzo della pagina
		<span class="aiuto">
			Parte finale del link di iscrizione, per esempio <code>duemiglia-2027</code>. Se lo lasci
			vuoto lo ricavo dal nome.
		</span>
		<input name="slug" value={valori.slug} maxlength="60" aria-invalid={Boolean(errori.slug)} />
		{#if errori.slug}<span class="errore-campo">{errori.slug}</span>{/if}
	</label>

	<div class="due">
		<label>
			Inizio
			<input
				type="datetime-local"
				name="dataInizio"
				value={valori.dataInizio}
				required
				aria-invalid={Boolean(errori.dataInizio)}
			/>
			{#if errori.dataInizio}<span class="errore-campo">{errori.dataInizio}</span>{/if}
		</label>
		<label>
			Fine
			<input
				type="datetime-local"
				name="dataFine"
				value={valori.dataFine}
				required
				aria-invalid={Boolean(errori.dataFine)}
			/>
			{#if errori.dataFine}<span class="errore-campo">{errori.dataFine}</span>{/if}
		</label>
	</div>

	<label>
		Luogo
		<input name="luogo" value={valori.luogo} maxlength="200" />
	</label>

	<label>
		Descrizione
		<span class="aiuto">Compare nella pagina pubblica dell'evento.</span>
		<textarea name="descrizione" rows="4" maxlength="2000">{valori.descrizione}</textarea>
	</label>

	<label>
		Cosa portare
		<span class="aiuto">Compare nell'email di riepilogo dopo la conferma.</span>
		<textarea name="cosaPortare" rows="2" maxlength="1000">{valori.cosaPortare}</textarea>
	</label>

	<label>
		Telefono del referente
		<span class="aiuto">Scritto nell'email di riepilogo, per le famiglie.</span>
		<input name="telefonoReferente" type="tel" value={valori.telefonoReferente} maxlength="40" />
	</label>

	<div class="due">
		<label>
			Posti
			<input
				type="number"
				name="postiMax"
				value={valori.postiMax}
				min="1"
				step="1"
				required
				aria-invalid={Boolean(errori.postiMax)}
			/>
			{#if errori.postiMax}<span class="errore-campo">{errori.postiMax}</span>{/if}
		</label>
		<div class="campo">
			<span class="etichetta">Adulti</span>
			<label class="casella">
				<input type="checkbox" name="adultiAmmessi" checked={valori.adultiAmmessi} />
				Ammessi i maggiorenni
			</label>
			{#if errori.adultiAmmessi}<span class="errore-campo">{errori.adultiAmmessi}</span>{/if}
		</div>
	</div>

	<div class="due">
		<label>
			Età minima
			<input
				type="number"
				name="etaMinima"
				value={valori.etaMinima}
				min="0"
				step="1"
				required
				aria-invalid={Boolean(errori.etaMinima)}
			/>
			{#if errori.etaMinima}<span class="errore-campo">{errori.etaMinima}</span>{/if}
		</label>
		<label>
			Età massima
			<span class="aiuto">Vuota se non c'è un limite.</span>
			<input
				type="number"
				name="etaMassima"
				value={valori.etaMassima}
				min="0"
				step="1"
				aria-invalid={Boolean(errori.etaMassima)}
			/>
			{#if errori.etaMassima}<span class="errore-campo">{errori.etaMassima}</span>{/if}
		</label>
	</div>

	<div class="due">
		<label>
			Apertura delle iscrizioni
			<input
				type="datetime-local"
				name="aperturaIscrizioni"
				value={valori.aperturaIscrizioni}
				required
				aria-invalid={Boolean(errori.aperturaIscrizioni)}
			/>
			{#if errori.aperturaIscrizioni}<span class="errore-campo">
					{errori.aperturaIscrizioni}
				</span>{/if}
		</label>
		<label>
			Chiusura delle iscrizioni
			<input
				type="datetime-local"
				name="chiusuraIscrizioni"
				value={valori.chiusuraIscrizioni}
				required
				aria-invalid={Boolean(errori.chiusuraIscrizioni)}
			/>
			{#if errori.chiusuraIscrizioni}<span class="errore-campo">
					{errori.chiusuraIscrizioni}
				</span>{/if}
		</label>
	</div>

	<label>
		Note per gli organizzatori
		<span class="aiuto">Solo per voi: non compaiono alle famiglie.</span>
		<textarea name="note" rows="2" maxlength="2000">{valori.note}</textarea>
	</label>

	<div>
		<button type="submit">{invio}</button>
	</div>
</form>

<style>
	.errore-campo {
		color: var(--penna-rossa);
		font-weight: 600;
		font-size: 0.9375rem;
	}

	.etichetta {
		font-weight: 600;
	}

	.casella {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 400;
		min-height: 2.75rem;
	}

	.casella input {
		width: 1.25rem;
		height: 1.25rem;
		min-height: 0;
	}

	@media (max-width: 30rem) {
		.due {
			grid-template-columns: 1fr;
		}
	}
</style>
