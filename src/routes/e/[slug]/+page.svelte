<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import ModuloCampi from '#lib/components/ModuloCampi.svelte';
	import { formatDataOra, formatIntervallo } from '#lib/format.ts';
	import {
		CHI_FIGLIO,
		CHI_ME,
		PASSO_INIZIALE,
		sezioniDi,
		type Percorso
	} from '#lib/modulo/campi.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let invio = $state(false);

	const evento = $derived(data.evento);
	/** Dati del passo 1, quando il server ha scelto il percorso e si compila il passo 2. */
	const passo2 = $derived(
		form?.passo === 2 && form.percorso && form.chi && form.dataNascita
			? {
					chi: form.chi,
					dataNascita: form.dataNascita,
					percorso: form.percorso,
					eta: form.eta ?? 0
				}
			: null
	);

	const INTRODUZIONE: Record<Percorso, string> = {
		A: "Compili tu, come genitore. Alla fine ti mandiamo un'email con il link per confermare: l'iscrizione vale solo dopo la conferma.",
		B: "Compili tu. Alla fine mandiamo al tuo genitore un'email con il link per autorizzarti: l'iscrizione vale solo dopo la sua conferma.",
		D: "Alla fine ti mandiamo un'email con il link per confermare: l'iscrizione vale solo dopo la conferma."
	};

	/** "2011-01-31" → "31/01/2011". */
	function dataItaliana(data: string): string {
		return data.split('-').reverse().join('/');
	}
</script>

<svelte:head>
	<title>{evento.nome} – Amici del Beholder</title>
</svelte:head>

<h1>{evento.nome}</h1>

<div class="foglio">
	<p><strong>Quando:</strong> {formatIntervallo(evento.dataInizio, evento.dataFine)}</p>
	{#if evento.luogo}<p><strong>Dove:</strong> {evento.luogo}</p>{/if}
	{#if evento.descrizione}<p class="descrizione">{evento.descrizione}</p>{/if}
	<p>
		<strong>Per chi:</strong> dai {evento.etaMinima} anni{#if evento.etaMassima !== null}
			ai {evento.etaMassima}{/if}{evento.adultiAmmessi
			? ', aperto anche agli adulti'
			: ', solo minorenni'}. {evento.postiMax} posti, in ordine di conferma. La partecipazione è gratuita.
	</p>
	{#if data.aperto}
		<p>
			<strong>Iscrizioni aperte</strong> fino al {formatDataOra(evento.chiusuraIscrizioni)}. Una
			iscrizione per persona: per iscrivere due fratelli si compila il modulo due volte.
		</p>
	{:else}
		<p class="messaggio errore">Le iscrizioni a questo evento non sono aperte.</p>
	{/if}
</div>

{#if data.aperto}
	<div class="foglio">
		<h2>Iscrizione</h2>

		{#if data.esauriti}
			<div class="messaggio errore">
				<p>
					I posti sono esauriti: chi si iscrive ora va in lista d'attesa e riceve un'email se si
					libera un posto.
				</p>
			</div>
		{/if}

		{#if form?.messaggio && !(passo2 && form.errori)}
			<div class="messaggio errore" role="alert"><p>{form.messaggio}</p></div>
		{/if}

		{#if passo2}
			<p class="riassunto">
				Stai iscrivendo
				<strong>
					{passo2.chi === CHI_ME ? 'te stesso o te stessa' : 'tuo figlio o tua figlia'}
				</strong>, nato/a il <strong>{dataItaliana(passo2.dataNascita)}</strong> ({passo2.eta} anni il
				giorno dell'evento).
				<a href={resolve('/e/[slug]', { slug: evento.slug })}>Cambia</a>
			</p>
			<p>{INTRODUZIONE[passo2.percorso]}</p>

			<form
				method="POST"
				action="?/iscrivi"
				class="colonna"
				novalidate
				use:enhance={() => {
					invio = true;
					return async ({ update }) => {
						await update({ reset: false });
						invio = false;
					};
				}}
			>
				{#if form?.errori}
					<div class="messaggio errore" role="alert"><p>{form.messaggio}</p></div>
				{/if}
				<input type="hidden" name="chi" value={passo2.chi} />
				<input type="hidden" name="dataNascita" value={passo2.dataNascita} />
				<ModuloCampi
					sezioni={sezioniDi(passo2.percorso, 'iscrizione')}
					valori={form?.valori}
					errori={form?.errori}
				/>
				<div>
					<button type="submit" disabled={invio}>
						{invio ? 'Invio in corso…' : "Invia l'iscrizione"}
					</button>
				</div>
			</form>
		{:else}
			<form method="POST" action="?/passo1" class="colonna" use:enhance>
				<fieldset
					class="campo"
					role="radiogroup"
					aria-required="true"
					aria-invalid={form?.campo === 'chi'}
				>
					<legend>{PASSO_INIZIALE.chi.etichetta}</legend>
					{#each [CHI_FIGLIO, CHI_ME] as opzione (opzione)}
						<label class="opzione">
							<input
								type="radio"
								name="chi"
								value={opzione}
								checked={form?.chi === opzione}
								required
							/>
							{opzione}
						</label>
					{/each}
				</fieldset>
				<label>
					{PASSO_INIZIALE.dataNascita.etichetta}
					<span class="aiuto">{PASSO_INIZIALE.dataNascita.aiuto}</span>
					<input
						type="date"
						name="dataNascita"
						value={form?.dataNascita ?? ''}
						max={data.oggi}
						min="1900-01-01"
						required
						aria-invalid={form?.campo === 'dataNascita'}
					/>
				</label>
				<div>
					<button type="submit">Continua</button>
				</div>
			</form>
		{/if}
	</div>
{/if}

<style>
	.descrizione {
		white-space: pre-line;
	}

	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
	}

	.campo > legend {
		font-weight: 600;
		padding: 0;
		margin-bottom: 0.25rem;
	}

	.opzione {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		font-weight: 400;
		min-height: 2.75rem;
	}

	.opzione input {
		width: 1.25rem;
		height: 1.25rem;
		min-height: 0;
		margin: 0;
	}

	.riassunto {
		background: var(--carta);
		border-radius: var(--raggio);
		padding: 0.75rem 1rem;
	}
</style>
