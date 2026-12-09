<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDataOra, formatIntervallo } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1>Iscrizioni agli eventi</h1>

{#if data.avviso}
	<div class="messaggio errore" role="alert">
		<p>
			In questo momento non riesco a mostrare gli eventi: riprova tra qualche minuto o scrivi a
			info@amicidelbeholder.it.
		</p>
	</div>
{:else if data.eventi.length === 0}
	<div class="foglio">
		<p>Al momento non ci sono iscrizioni aperte. Seguici per i prossimi eventi!</p>
		<p class="tenue">Per informazioni: info@amicidelbeholder.it</p>
	</div>
{:else}
	<ul class="eventi">
		{#each data.eventi as evento (evento.id)}
			<li class="foglio">
				<h2>{evento.nome}</h2>
				<p>
					{formatIntervallo(evento.dataInizio, evento.dataFine)}{#if evento.luogo}
						· {evento.luogo}{/if}
				</p>
				{#if evento.descrizione}<p>{evento.descrizione}</p>{/if}
				<p class="tenue">
					Dai {evento.etaMinima} anni{#if evento.etaMassima !== null}
						ai {evento.etaMassima}{/if}{evento.adultiAmmessi ? ', aperto anche agli adulti' : ''} ·
					{evento.postiMax} posti · iscrizioni fino al {formatDataOra(evento.chiusuraIscrizioni)}
				</p>
				<a class="pulsante" href={resolve('/e/[slug]', { slug: evento.slug })}>Iscriviti</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.eventi {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 1rem;
	}

	.eventi .foglio + .foglio {
		margin-top: 0;
	}
</style>
