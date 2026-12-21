<script lang="ts">
	import { resolve } from '$app/paths';
	import AvvisoRimando from '#lib/components/AvvisoRimando.svelte';
	import { conPunto, fasciaEta, formatIntervallo } from '#lib/format.ts';
	import { AVVISI_ORGANIZZATORI } from '#lib/rimandi.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Eventi – Amici del Beholder</title>
</svelte:head>

<div class="intestazione">
	<h1>Eventi</h1>
	<a class="pulsante" href={resolve('/organizzatori/eventi/nuovo')}>Nuovo evento</a>
	<a href={resolve('/organizzatori/guida')}>Guida per gli organizzatori</a>
</div>

<AvvisoRimando avvisi={AVVISI_ORGANIZZATORI} />

{#if data.eventi.length === 0}
	<div class="foglio">
		<p>Nessun evento{data.archiviati ? '' : ' in corso'}. Creane uno con "Nuovo evento".</p>
	</div>
{:else}
	<ul class="eventi">
		{#each data.eventi as evento (evento.id)}
			<li class="foglio">
				<a href={resolve('/organizzatori/eventi/[id]', { id: evento.id })} class="nome">
					{evento.nome}
				</a>
				<span class="stato stato-{evento.stato.toLowerCase()}">{evento.stato}</span>
				<p class="tenue">
					{conPunto(formatIntervallo(evento.dataInizio, evento.dataFine), evento.luogo)}
				</p>
				<p class="tenue">
					{evento.postiMax} posti · {fasciaEta(
						evento.etaMinima,
						evento.etaMassima
					)}{evento.adultiAmmessi ? ', adulti ammessi' : ', solo minorenni'}
				</p>
			</li>
		{/each}
	</ul>
{/if}

<p class="tenue">
	{#if data.archiviati}
		<a href={resolve('/organizzatori')}>Nascondi gli eventi archiviati</a>
	{:else}
		<a href="{resolve('/organizzatori')}?archiviati=1">Mostra anche gli eventi archiviati</a>
	{/if}
</p>

<style>
	/* Titolo centrato e, sotto, il pulsante per creare un evento */
	.intestazione {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1.25rem;
	}

	.intestazione h1 {
		margin: 0;
	}

	.eventi {
		list-style: none;
		margin: 0 0 1rem;
		padding: 0;
		display: grid;
		gap: 1rem;
	}

	.eventi .foglio + .foglio {
		margin-top: 0;
	}

	.nome {
		font-size: 1.125rem;
		font-weight: 700;
	}

	.eventi p {
		margin: 0.25rem 0 0;
	}

	.stato {
		display: inline-block;
		margin-left: 0.5rem;
		padding: 0.125rem 0.625rem;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 700;
		border: 1px solid var(--bordo);
	}

	.stato-aperto {
		background: var(--fondo-ok);
		border-color: var(--verde);
		color: var(--verde);
	}

	.stato-bozza {
		background: var(--carta);
	}
</style>
