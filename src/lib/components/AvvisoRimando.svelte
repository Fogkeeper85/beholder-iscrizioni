<script lang="ts">
	import { page } from '$app/state';
	import { testoAvviso } from '#lib/rimandi.ts';

	/** L'avviso scritto nell'indirizzo (`?avviso=…`) da un rimando, vedi `#lib/rimandi.ts`. */
	let { avvisi }: { avvisi: Record<string, string> } = $props();

	const testo = $derived(testoAvviso(avvisi, page.url.searchParams.get('avviso')));
</script>

{#if testo}
	<div class="messaggio" role="status"><p>{testo}</p></div>
{/if}
