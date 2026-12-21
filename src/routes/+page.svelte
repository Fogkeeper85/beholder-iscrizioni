<script lang="ts">
	import { resolve } from '$app/paths';
	import AvvisoRimando from '#lib/components/AvvisoRimando.svelte';
	import { conPunto, fasciaEta, formatDataOra, formatIntervallo } from '#lib/format.ts';
	import { AVVISI_PUBBLICI } from '#lib/rimandi.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1>Iscrizioni agli eventi</h1>

<AvvisoRimando avvisi={AVVISI_PUBBLICI} />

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
			<li class="foglio avviso">
				<h2>{evento.nome}</h2>
				<p>
					{conPunto(formatIntervallo(evento.dataInizio, evento.dataFine), evento.luogo)}
				</p>
				{#if evento.descrizione}<p>{evento.descrizione}</p>{/if}
				<p class="tenue">
					Per partecipanti {fasciaEta(evento.etaMinima, evento.etaMassima)}{evento.adultiAmmessi
						? ', aperto anche agli adulti'
						: ''} ·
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
		gap: 2rem;
	}

	.eventi .foglio + .foglio {
		margin-top: 0;
	}

	/* gli avvisi appesi non sono tutti dritti allo stesso modo */
	.eventi > li:nth-child(even) {
		transform: rotate(0.8deg);
	}
</style>
