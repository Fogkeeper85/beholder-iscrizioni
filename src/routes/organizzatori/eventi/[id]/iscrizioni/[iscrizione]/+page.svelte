<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const i = $derived(data.iscrizione);

	/** Numero da comporre: solo cifre e il + iniziale. */
	function numero(telefono: string): string {
		return telefono.replace(/(?!^\+)[^\d]/g, '');
	}
</script>

<svelte:head>
	<title>{i.nome} – Amici del Beholder</title>
</svelte:head>

<p class="indietro">
	<a href={resolve('/organizzatori/eventi/[id]/iscrizioni', { id: data.evento.id })}>
		← Iscrizioni: {data.evento.nome}
	</a>
</p>
<h1>{i.nome}</h1>

{#if form?.messaggio}
	<div class="messaggio {form.errore ? 'errore' : 'ok'}" role="status">
		<p>{form.messaggio}</p>
	</div>
{/if}

<div class="foglio">
	<p class="stato">
		<strong>{i.stato}</strong>{#if i.posizione}
			, n. {i.posizione} in lista d'attesa{/if}
	</p>
	<dl>
		<dt>Codice</dt>
		<dd>{i.codice}</dd>
		{#if i.percorso}
			<dt>Come</dt>
			<dd>{i.percorso}</dd>
		{/if}
		{#if i.nascita}
			<dt>Data di nascita</dt>
			<dd>{i.nascita}</dd>
		{/if}
		{#each data.scheda as voce (voce.colonna)}
			<dt>{voce.etichetta}</dt>
			<dd>
				{#if voce.tipo === 'email'}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<a href="mailto:{voce.valore}">{voce.valore}</a>
				{:else if voce.tipo === 'telefono'}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<a href="tel:{numero(voce.valore)}">{voce.valore}</a>
				{:else}
					{voce.valore}
				{/if}
			</dd>
		{/each}
		{#if i.iscritta}
			<dt>Iscritta il</dt>
			<dd>{i.iscritta}</dd>
		{/if}
		{#if i.promemoria}
			<dt>Promemoria inviato il</dt>
			<dd>{i.promemoria}</dd>
		{/if}
		{#if i.confermata}
			<dt>Confermata il</dt>
			<dd>{i.confermata}{i.confermante ? ` da ${i.confermante}` : ''}</dd>
		{/if}
		{#if i.operatore}
			<dt>Ultima modifica</dt>
			<dd>{i.operatore}</dd>
		{/if}
	</dl>
</div>

<div class="foglio">
	<h2>Note</h2>
	<form
		method="POST"
		action="?/note"
		class="colonna"
		use:enhance={() =>
			({ update }) =>
				update({ reset: false })}
	>
		<label>
			Note per gli organizzatori
			<textarea name="note" rows="3" maxlength={data.maxNote}>{i.note}</textarea>
			<span class="aiuto">Le vede solo chi organizza; si cancellano con l'iscrizione.</span>
		</label>
		<p><button type="submit" class="secondario">Salva le note</button></p>
	</form>
</div>

{#if data.azioni.length > 0}
	<div class="foglio">
		<h2>Azioni</h2>
		{#if data.azioni.includes('verificata')}
			<form method="POST" action="?/verificata" use:enhance>
				<p>
					Hai controllato e va tutto bene? L'iscrizione torna
					{i.confermata ? 'confermata' : 'in attesa di conferma'}.
				</p>
				<p><button type="submit">Verifica fatta</button></p>
			</form>
		{/if}
		{#if data.azioni.includes('daVerificare')}
			<form method="POST" action="?/daVerificare" use:enhance>
				<p>
					Se c'è un dubbio, per esempio sul genitore, segnala da verificare: chi apre il link legge
					che lo contatterete voi.{i.confermata ? ' Il posto resta suo.' : ''}
				</p>
				<p><button type="submit" class="secondario">Segna da verificare</button></p>
			</form>
		{/if}
		{#if data.azioni.includes('annulla')}
			<form method="POST" action="?/annulla" use:enhance>
				<p>
					Se l'iscrizione aveva un posto, il primo in lista d'attesa entra da solo e riceve l'email.
					A chi viene annullato non arriva nessuna email: avvisalo tu.
				</p>
				<label class="sicuro">
					<input type="checkbox" name="sicuro" value="si" required />
					Sì, annulla l'iscrizione di {i.nome}
				</label>
				<p><button type="submit" class="pericoloso">Annulla l'iscrizione</button></p>
			</form>
		{/if}
	</div>
{/if}

<style>
	.stato {
		margin: 0 0 0.75rem;
		font-size: 1.125rem;
		text-align: center;
	}

	dl {
		display: grid;
		grid-template-columns: minmax(8rem, auto) 1fr;
		gap: 0.375rem 1rem;
		margin: 0;
	}

	dt {
		font-weight: 700;
	}

	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}

	@media (max-width: 30rem) {
		dl {
			grid-template-columns: 1fr;
			gap: 0;
		}

		dd {
			margin-bottom: 0.5rem;
		}
	}

	form + form {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--bordo);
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
</style>
