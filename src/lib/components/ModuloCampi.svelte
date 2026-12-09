<script lang="ts">
	/**
	 * Disegna le sezioni e i campi di un percorso così come li descrive `campi.ts`: nessun campo
	 * è scritto a mano nelle pagine. Va messo dentro un <form>; i valori e gli errori arrivano
	 * dal server (modulo reinviato con errori) oppure sono vuoti.
	 */
	import { resolve } from '$app/paths';
	import type { FullAutoFill } from 'svelte/elements';
	import type { SezioneConCampi } from '#lib/modulo/campi.ts';
	import { INFORMATIVA_BREVE } from '#lib/modulo/privacy.ts';
	import type { Errori, Valori } from '#lib/modulo/validazione.ts';

	interface Props {
		sezioni: SezioneConCampi[];
		valori?: Valori;
		errori?: Errori;
	}

	let { sezioni, valori = {}, errori = {} }: Props = $props();

	const privacy = resolve('/privacy');

	function testo(id: string): string {
		const valore = valori[id];
		return typeof valore === 'string' ? valore : '';
	}

	const TIPO_INPUT = { testo: 'text', email: 'email', telefono: 'tel' } as const;
	const AUTOCOMPLETE: Record<string, FullAutoFill> = {
		emailPartecipante: 'email',
		cellulare: 'tel',
		nomeConfermante: 'name'
	};
</script>

{#each sezioni as sezione (sezione.id)}
	<fieldset class="sezione">
		<legend>{sezione.titolo}</legend>
		{#if sezione.descrizione}
			<p class="aiuto">{sezione.descrizione}</p>
		{/if}
		{#if sezione.linkPrivacy}
			<p class="aiuto informativa">
				{INFORMATIVA_BREVE}
				<a href={privacy} target="_blank" rel="noopener">Leggi l'informativa completa</a>.
			</p>
		{/if}

		{#each sezione.campi as campo (campo.id)}
			{@const errore = errori[campo.id]}
			{@const idAiuto = campo.aiuto ? `${campo.id}-aiuto` : undefined}
			{@const idErrore = errore ? `${campo.id}-errore` : undefined}
			{@const descritto = [idAiuto, idErrore].filter(Boolean).join(' ') || undefined}

			{#if campo.tipo === 'scelta'}
				<fieldset
					class="campo"
					role="radiogroup"
					aria-describedby={descritto}
					aria-invalid={Boolean(errore)}
					aria-required={campo.obbligatorio}
				>
					<legend>
						{campo.etichetta}{#if !campo.obbligatorio}<span class="tenue"> (facoltativo)</span>{/if}
					</legend>
					{#if campo.aiuto}<span class="aiuto" id={idAiuto}>{campo.aiuto}</span>{/if}
					{#each campo.opzioni ?? [] as opzione (opzione)}
						<label class="opzione">
							<input
								type="radio"
								name={campo.id}
								value={opzione}
								checked={testo(campo.id) === opzione}
								required={campo.obbligatorio}
							/>
							{opzione}
						</label>
					{/each}
					{#if errore}<span class="errore-campo" id={idErrore}>{errore}</span>{/if}
				</fieldset>
			{:else if campo.tipo === 'casella'}
				<fieldset class="campo" aria-describedby={descritto}>
					<legend>{campo.etichetta}</legend>
					{#if campo.aiuto}
						<span class="aiuto" id={idAiuto}>
							{campo.aiuto}
							{#if campo.linkPrivacy}
								<a href={privacy} target="_blank" rel="noopener">Apri l'informativa</a>.
							{/if}
						</span>
					{/if}
					<label class="opzione">
						<input
							type="checkbox"
							name={campo.id}
							checked={valori[campo.id] === true}
							required={campo.obbligatorio}
							aria-invalid={Boolean(errore)}
						/>
						{campo.testoCasella}
					</label>
					{#if errore}<span class="errore-campo" id={idErrore}>{errore}</span>{/if}
				</fieldset>
			{:else}
				<!-- Etichetta sola nel <label>: aiuto ed errore arrivano agli screen reader come descrizione -->
				<div class="campo">
					<label for="campo-{campo.id}">
						{campo.etichetta}{#if !campo.obbligatorio}<span class="tenue"> (facoltativo)</span>{/if}
					</label>
					{#if campo.aiuto}<span class="aiuto" id={idAiuto}>{campo.aiuto}</span>{/if}
					<input
						id="campo-{campo.id}"
						type={TIPO_INPUT[campo.tipo]}
						name={campo.id}
						value={testo(campo.id)}
						required={campo.obbligatorio}
						maxlength={campo.maxLunghezza}
						autocomplete={AUTOCOMPLETE[campo.id] ?? 'off'}
						inputmode={campo.tipo === 'telefono' ? 'tel' : undefined}
						aria-invalid={Boolean(errore)}
						aria-describedby={descritto}
					/>
					{#if errore}<span class="errore-campo" id={idErrore}>{errore}</span>{/if}
				</div>
			{/if}
		{/each}
	</fieldset>
{/each}

<style>
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
	}

	.sezione {
		display: grid;
		gap: 1rem;
		padding-top: 0.5rem;
	}

	.sezione + .sezione {
		border-top: 1px solid var(--bordo);
		padding-top: 1.25rem;
	}

	.sezione > legend {
		font-size: 1.25rem;
		font-weight: 700;
		padding: 0;
		margin-bottom: 0.25rem;
		float: left;
		width: 100%;
	}

	.sezione > p.aiuto {
		margin: 0;
		clear: left;
	}

	.informativa {
		background: var(--carta);
		border-radius: var(--raggio);
		padding: 0.75rem 1rem;
	}

	.campo > legend {
		font-weight: 600;
		padding: 0;
		margin-bottom: 0.25rem;
	}

	.opzione {
		display: flex;
		align-items: flex-start;
		gap: 0.625rem;
		font-weight: 400;
		min-height: 2.75rem;
		padding: 0.5rem 0;
	}

	.opzione input {
		width: 1.25rem;
		height: 1.25rem;
		min-height: 0;
		margin: 0.125rem 0 0;
		flex: none;
	}

	.errore-campo {
		color: var(--penna-rossa);
		font-weight: 600;
		font-size: 0.9375rem;
	}
</style>
