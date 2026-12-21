<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AvvisoRimando from '#lib/components/AvvisoRimando.svelte';
	import { AVVISI_ORGANIZZATORI } from '#lib/rimandi.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Filtri per stato: chiave nell'indirizzo (?stato=…), etichetta, stati compresi. */
	const FILTRI = [
		{ chiave: 'tutte', etichetta: 'Tutte', stati: null },
		{ chiave: 'confermate', etichetta: 'Confermate', stati: ['Confermata'] },
		{ chiave: 'verificare', etichetta: 'Da verificare', stati: ['Da verificare'] },
		{ chiave: 'attesa', etichetta: "Lista d'attesa", stati: ["Lista d'attesa"] },
		{ chiave: 'daconfermare', etichetta: 'Da confermare', stati: ['In attesa di conferma'] },
		{ chiave: 'chiuse', etichetta: 'Annullate e scadute', stati: ['Annullata', 'Scaduta'] }
	] as const;

	const filtro = $derived(
		FILTRI.find((f) => f.chiave === page.url.searchParams.get('stato')) ?? FILTRI[0]
	);
	let cerca = $state('');

	/** Minuscolo e senza accenti, per cercare "nicolo" e trovare "Nicolò". */
	function semplice(testo: string): string {
		return testo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
	}

	function quante(stati: readonly string[] | null): number {
		return stati ? data.voci.filter((v) => stati.includes(v.stato)).length : data.voci.length;
	}

	const visibili = $derived.by(() => {
		const parole = semplice(cerca).split(/\s+/).filter(Boolean);
		const stati: readonly string[] | null = filtro.stati;
		return data.voci.filter((v) => {
			if (stati && !stati.includes(v.stato)) return false;
			const dove = semplice(`${v.nome} ${v.genitore} ${v.codice}`);
			return parole.every((parola) => dove.includes(parola));
		});
	});

	/** Classe del bollino di stato. */
	function tono(stato: string): string {
		if (stato === 'Confermata') return 'verde';
		if (stato === 'Da verificare') return 'rosso';
		if (stato === "Lista d'attesa" || stato === 'In attesa di conferma') return 'giallo';
		return 'grigio';
	}
</script>

<svelte:head>
	<title>Iscrizioni: {data.evento.nome} – Amici del Beholder</title>
</svelte:head>

<p class="indietro">
	<a href={resolve('/organizzatori/eventi/[id]', { id: data.evento.id })}>← {data.evento.nome}</a>
</p>
<h1>Iscrizioni</h1>

<AvvisoRimando avvisi={AVVISI_ORGANIZZATORI} />

{#if page.url.searchParams.has('cancellata')}
	<div class="messaggio ok" role="status">
		<p>
			Dati dell'iscrizione cancellati, insieme alle email inviate che la riguardavano ({Number(
				page.url.searchParams.get('cancellata')
			) || 0}).
		</p>
	</div>
{/if}

<div class="foglio">
	<p class="conteggio">
		<strong>{data.contatori.occupati}</strong>
		{data.contatori.occupati === 1 ? 'posto occupato' : 'posti occupati'} su {data.evento.postiMax}
	</p>
	<p class="tenue riassunto">
		{data.contatori.confermate}
		{data.contatori.confermate === 1 ? 'confermata' : 'confermate'} ·
		{data.contatori.daVerificare} da verificare · {data.contatori.listaAttesa} in lista d'attesa ·
		{data.contatori.inAttesa} da confermare · {data.contatori.chiuse}
		{data.contatori.chiuse === 1 ? 'annullata o scaduta' : 'annullate o scadute'}
	</p>
</div>

<div class="foglio">
	<nav class="schede" aria-label="Filtra per stato">
		{#each FILTRI as f (f.chiave)}
			<a
				href="{resolve('/organizzatori/eventi/[id]/iscrizioni', {
					id: data.evento.id
				})}{f.chiave === 'tutte' ? '' : `?stato=${f.chiave}`}"
				aria-current={filtro.chiave === f.chiave ? 'page' : undefined}
				data-sveltekit-noscroll
				data-sveltekit-replacestate
			>
				{f.etichetta} ({quante(f.stati)})
			</a>
		{/each}
	</nav>

	<label class="cerca">
		Cerca per nome, genitore o codice
		<input type="search" bind:value={cerca} autocomplete="off" />
	</label>

	{#if visibili.length === 0}
		<p class="vuoto">
			{data.voci.length === 0
				? 'Ancora nessuna iscrizione.'
				: 'Nessuna iscrizione con questi filtri.'}
		</p>
	{:else}
		<ul class="registro">
			{#each visibili as voce (voce.id)}
				<li>
					<a
						class="riga"
						href={resolve('/organizzatori/eventi/[id]/iscrizioni/[iscrizione]', {
							id: data.evento.id,
							iscrizione: voce.id
						})}
					>
						<span class="nome">{voce.nome}</span>
						<span class="bollino {tono(voce.stato)}">
							{voce.stato}{voce.posizione ? ` n. ${voce.posizione}` : ''}
						</span>
						<span class="dettagli">
							{[
								voce.eta === null ? null : `${voce.eta} anni`,
								voce.percorso,
								voce.genitore ? `genitore: ${voce.genitore}` : null,
								voce.quando,
								`codice ${voce.codice}`
							]
								.filter(Boolean)
								.join(' · ')}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.conteggio {
		margin: 0;
		font-size: 1.25rem;
		text-align: center;
	}

	.riassunto {
		margin: 0.25rem 0 0;
		text-align: center;
	}

	.cerca {
		display: block;
		margin: 0.5rem 0 1rem;
	}

	.cerca input {
		display: block;
		width: 100%;
		margin-top: 0.25rem;
	}

	.vuoto {
		margin: 0;
		text-align: center;
	}

	.registro {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.registro li + li {
		border-top: 1px solid var(--bordo);
	}

	.riga {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.125rem 0.75rem;
		padding: 0.625rem 0.25rem;
		color: inherit;
		text-decoration: none;
	}

	.riga:hover .nome,
	.riga:focus-visible .nome {
		text-decoration: underline;
	}

	.nome {
		font-weight: 700;
		color: var(--inchiostro);
	}

	.dettagli {
		grid-column: 1 / -1;
		font-size: 0.875rem;
		color: var(--testo-tenue);
	}

	.bollino {
		align-self: start;
		padding: 0.0625rem 0.5rem;
		border: 1px solid currentColor;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.verde {
		color: var(--verde);
	}

	.rosso {
		color: var(--penna-rossa);
	}

	.giallo {
		color: #6a4c00;
	}

	.grigio {
		color: var(--testo-tenue);
	}
</style>
