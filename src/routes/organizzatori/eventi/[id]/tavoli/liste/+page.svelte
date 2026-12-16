<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const gruppi = $derived([
		...data.tavoli.map((t) => ({
			chiave: t.id,
			titolo: t.nome,
			sotto: `${t.master ? `Master: ${t.master} · ` : ''}${t.persone.length} su ${t.posti} posti`,
			persone: t.persone
		})),
		...(data.senzaTavolo.length > 0
			? [{ chiave: 'senza', titolo: 'Senza tavolo', sotto: '', persone: data.senzaTavolo }]
			: [])
	]);
</script>

<svelte:head>
	<title>Liste per tavolo: {data.evento.nome} – Amici del Beholder</title>
</svelte:head>

<p class="indietro non-stampare">
	<a href={resolve('/organizzatori/eventi/[id]/tavoli', { id: data.evento.id })}>← Tavoli</a>
</p>
<h1>Liste per tavolo</h1>
<p class="sottotitolo">{data.evento.nome} · {data.evento.quando}</p>
<p class="non-stampare centrato">
	<button type="button" onclick={() => window.print()}>Stampa</button>
</p>

{#each gruppi as gruppo (gruppo.chiave)}
	<section class="foglio lista">
		<h2>{gruppo.titolo}</h2>
		{#if gruppo.sotto}<p class="tenue">{gruppo.sotto}</p>{/if}
		{#if gruppo.persone.length === 0}
			<p>Nessuno.</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th scope="col">Nome</th>
						<th scope="col">Età</th>
						<th scope="col">Uscita</th>
						<th scope="col">Foto e video</th>
					</tr>
				</thead>
				<tbody>
					{#each gruppo.persone as p (p.id)}
						<tr>
							<td>{p.nome}</td>
							<td>{p.eta ?? '—'}</td>
							<td>{p.uscita || 'adulto'}</td>
							<td class:no={p.foto.no}>{p.foto.testo}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>
{/each}

<style>
	.sottotitolo,
	.centrato {
		text-align: center;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9375rem;
	}

	th,
	td {
		padding: 0.375rem 0.5rem;
		border-bottom: 1px solid var(--bordo);
		text-align: left;
		vertical-align: top;
	}

	.no {
		color: var(--penna-rossa);
		font-weight: 700;
	}

	/* Stampa: un tavolo per pagina, solo le liste */
	@media print {
		.non-stampare {
			display: none;
		}

		.lista + .lista {
			break-before: page;
		}

		.no {
			color: inherit;
			text-decoration: underline;
		}
	}
</style>
