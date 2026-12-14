<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ModuloCampi from '#lib/components/ModuloCampi.svelte';
	import { conPunto, formatIntervallo } from '#lib/format.ts';
	import { sezioniDi } from '#lib/modulo/campi.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let invio = $state(false);
	const avvisoEmail = $derived(page.url.searchParams.get('avviso') === 'email');
</script>

<svelte:head>
	<title>Conferma dell'iscrizione – Amici del Beholder</title>
</svelte:head>

{#if !data.trovata}
	<h1>Link non valido</h1>
	<div class="foglio">
		<p>
			Questo link di conferma non è valido, oppure l'iscrizione è stata cancellata. Controlla di
			aver aperto il link completo dall'email.
		</p>
		<p>Se il problema resta scrivi a info@amicidelbeholder.it.</p>
	</div>
{:else}
	{@const b = data.percorso === 'B'}
	{@const adulto = data.percorso === 'D'}
	{@const chi = adulto ? 'La tua iscrizione' : `L'iscrizione di ${data.nomePartecipante}`}
	{@const chiMinuscolo = adulto ? 'la tua iscrizione' : `l'iscrizione di ${data.nomePartecipante}`}

	<h1>
		{#if data.stato === 'In attesa di conferma'}
			{b ? `Autorizza l'iscrizione di ${data.nomePartecipante}` : "Conferma l'iscrizione"}
		{:else}
			Iscrizione a {data.evento.nome}
		{/if}
	</h1>

	<div class="foglio">
		<p>
			<strong>{data.evento.nome}</strong> ·
			{conPunto(formatIntervallo(data.evento.dataInizio, data.evento.dataFine), data.evento.luogo)}
		</p>
		<p class="tenue">Codice dell'iscrizione: <strong>{data.codice}</strong></p>
	</div>

	<div class="foglio">
		{#if data.stato === 'Confermata'}
			<div class="messaggio ok">
				<p><strong>{chi} è confermata: il posto c'è.</strong></p>
			</div>
			{#if avvisoEmail}
				<div class="messaggio errore">
					<p>
						Non siamo riusciti a mandare l'email di riepilogo, ma l'iscrizione è registrata. Prendi
						nota del codice qui sopra.
					</p>
				</div>
			{:else}
				<p>
					Ti abbiamo mandato un'email di riepilogo con cosa portare e il telefono del referente.
				</p>
			{/if}
			<p>
				All'ingresso {adulto ? 'ti diciamo' : 'vi diciamo'} a quale tavolo giocare. Se non
				{adulto ? 'puoi' : 'potete'} più venire {adulto ? 'scrivi' : 'scrivete'} a info@amicidelbeholder.it:
				il posto passa a chi è in lista d'attesa.
			</p>
		{:else if data.stato === "Lista d'attesa"}
			<div class="messaggio errore">
				<p><strong>I posti sono già tutti presi: {chiMinuscolo} è in lista d'attesa.</strong></p>
			</div>
			<p>
				Se si libera un posto lo assegniamo in ordine di conferma e {adulto ? 'ti' : 'vi'} scriviamo subito:
				non serve fare nulla.
			</p>
		{:else if data.stato === 'Scaduta'}
			<div class="messaggio errore">
				<p>
					Il tempo per confermare è finito e l'iscrizione non vale più. Se ci sono ancora posti puoi
					rifarla dalla
					<a href={resolve('/e/[slug]', { slug: data.evento.slug })}>pagina dell'evento</a>.
				</p>
			</div>
		{:else if data.stato === 'Annullata'}
			<div class="messaggio errore">
				<p>
					Questa iscrizione è stata annullata. Per informazioni scrivi a info@amicidelbeholder.it.
				</p>
			</div>
		{:else if data.stato === 'Da verificare'}
			<p>Stiamo controllando questa iscrizione: ti contatteremo noi.</p>
		{:else if !data.confermabile}
			<div class="messaggio errore">
				<p>Non si può più confermare: l'evento è già iniziato o concluso.</p>
			</div>
		{:else}
			{#if b}
				<p>
					{data.nomePartecipante} si è iscritto/a da solo/a e ha indicato te come genitore. Controlla
					i dati e, se sei d'accordo, rispondi alle domande qui sotto.
				</p>
			{:else}
				<p>Controlla i dati e conferma: da quel momento il posto è assegnato.</p>
			{/if}

			<dl class="riepilogo">
				{#each data.riepilogo as voce (voce.etichetta)}
					<dt>{voce.etichetta}</dt>
					<dd>{voce.valore}</dd>
				{/each}
			</dl>
			<p class="tenue">
				Se qualcosa è sbagliato scrivi a info@amicidelbeholder.it prima di confermare.
			</p>

			<form
				method="POST"
				action="?/conferma"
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
				{#if form?.messaggio}
					<div class="messaggio errore" role="alert"><p>{form.messaggio}</p></div>
				{/if}
				<ModuloCampi
					sezioni={sezioniDi(data.percorso, 'conferma')}
					valori={form?.valori}
					errori={form?.errori}
				/>
				<div>
					<button type="submit" disabled={invio}>
						{invio ? 'Invio in corso…' : b ? "Autorizza l'iscrizione" : "Conferma l'iscrizione"}
					</button>
				</div>
			</form>
		{/if}
	</div>
{/if}

<style>
	.riepilogo {
		display: grid;
		grid-template-columns: minmax(8rem, auto) 1fr;
		gap: 0.375rem 1rem;
		margin: 0 0 1rem;
	}

	.riepilogo dt {
		color: var(--testo-tenue);
	}

	.riepilogo dd {
		margin: 0;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	@media (max-width: 30rem) {
		.riepilogo {
			grid-template-columns: 1fr;
			gap: 0;
		}

		.riepilogo dd {
			margin-bottom: 0.5rem;
		}
	}
</style>
