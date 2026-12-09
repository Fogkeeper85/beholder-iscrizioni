<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Eventi – Amici del Beholder</title>
</svelte:head>

<h1>Eventi</h1>

<div class="foglio">
	<p>
		Ciao {data.organizzatore.nome}, sei entrato come
		<strong>{data.organizzatore.ruolo.toLowerCase()}</strong>.
	</p>
	<p class="tenue">L'elenco degli eventi e la creazione di un evento arrivano con il passo F1.4.</p>
</div>
