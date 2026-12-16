<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/**
	 * Presenze segnate, per id: si aggiornano subito al tocco (senza aspettare SharePoint) e
	 * tornano indietro se il server dice di no. Si ricalcolano quando la pagina ricarica i dati.
	 */
	let presenti = $derived(Object.fromEntries(data.voci.map((v) => [v.id, v.presente])));
	let errore = $state('');
	let cerca = $state('');

	function semplice(testo: string): string {
		return testo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
	}

	const visibili = $derived.by(() => {
		const parole = semplice(cerca).split(/\s+/).filter(Boolean);
		return data.voci.filter((v) => parole.every((p) => semplice(v.nome).includes(p)));
	});
	const quanti = $derived(Object.values(presenti).filter(Boolean).length);

	/** Numero da comporre: solo cifre e il + iniziale. */
	function numero(telefono: string): string {
		return telefono.replace(/(?!^\+)[^\d]/g, '');
	}
</script>

<svelte:head>
	<title>Presenze: {data.evento.nome} – Amici del Beholder</title>
</svelte:head>

<p class="indietro">
	<a href={resolve('/organizzatori/eventi/[id]', { id: data.evento.id })}>← {data.evento.nome}</a>
</p>
<h1>Presenze</h1>

<div class="foglio">
	<p class="conteggio" aria-live="polite">
		Presenti <strong>{quanti}</strong> su {data.voci.length}
	</p>
</div>

{#if errore}
	<div class="messaggio errore" role="alert"><p>{errore}</p></div>
{/if}

<div class="foglio">
	{#if data.voci.length === 0}
		<p class="vuoto">Nessuna iscrizione confermata.</p>
	{:else}
		<label class="cerca">
			Cerca per nome
			<input type="search" bind:value={cerca} autocomplete="off" />
		</label>
		<ul class="presenze">
			{#each visibili as voce (voce.id)}
				<li class:presente={presenti[voce.id]}>
					<div class="chi">
						<span class="nome">{voce.nome}</span>
						{#if voce.eta !== null}<span class="eta">{voce.eta} anni</span>{/if}
						{#if voce.daVerificare}<span class="verificare">da verificare</span>{/if}
					</div>
					<form
						method="POST"
						action="?/presenza"
						use:enhance={() => {
							const prima = presenti[voce.id];
							presenti = { ...presenti, [voce.id]: !prima };
							errore = '';
							return ({ result }) => {
								if (result.type !== 'success') {
									presenti = { ...presenti, [voce.id]: prima };
									errore =
										result.type === 'failure' && typeof result.data?.messaggio === 'string'
											? result.data.messaggio
											: `Presenza di ${voce.nome} non salvata: riprova.`;
								}
							};
						}}
					>
						<input type="hidden" name="id" value={voce.id} />
						<input type="hidden" name="presente" value={presenti[voce.id] ? 'no' : 'si'} />
						<button
							type="submit"
							class="segna"
							class:secondario={!presenti[voce.id]}
							aria-pressed={presenti[voce.id]}
							aria-label="{voce.nome}: {presenti[voce.id] ? 'presente' : 'non ancora arrivato'}"
						>
							{presenti[voce.id] ? '✓ Presente' : 'Segna presente'}
						</button>
					</form>
					<ul class="dettagli">
						{#if voce.uscita}<li><strong>Uscita:</strong> {voce.uscita}</li>{/if}
						{#if voce.telefono}
							<li>
								<strong>Cellulare:</strong>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
								<a href="tel:{numero(voce.telefono)}">{voce.telefono}</a>
							</li>
						{/if}
						<li class:no={voce.foto.no}><strong>Foto e video:</strong> {voce.foto.testo}</li>
					</ul>
				</li>
			{/each}
		</ul>
		{#if visibili.length === 0}
			<p class="vuoto">Nessun nome trovato.</p>
		{/if}
	{/if}
</div>

<style>
	.conteggio {
		margin: 0;
		font-size: 1.375rem;
		text-align: center;
	}

	.vuoto {
		margin: 0;
		text-align: center;
	}

	.cerca {
		display: block;
		margin: 0 0 1rem;
	}

	.cerca input {
		display: block;
		width: 100%;
		margin-top: 0.25rem;
	}

	.presenze {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.presenze > li {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.25rem 0.75rem;
		align-items: center;
		padding: 0.75rem 0.25rem;
	}

	.presenze > li + li {
		border-top: 1px solid var(--bordo);
	}

	.presente .nome {
		color: var(--verde);
	}

	.chi {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.5rem;
		align-items: baseline;
	}

	.nome {
		font-weight: 700;
		font-size: 1.125rem;
	}

	.eta {
		color: var(--testo-tenue);
	}

	.verificare {
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--penna-rossa);
	}

	form {
		margin: 0;
	}

	.segna {
		min-width: 9.5rem;
		min-height: 3rem;
	}

	.dettagli {
		grid-column: 1 / -1;
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: 0.9375rem;
	}

	.dettagli .no {
		color: var(--penna-rossa);
		font-weight: 700;
	}
</style>
