<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	/** Voce evidenziata: la pagina stessa o una sua sottopagina. */
	function attuale(percorso: string): boolean {
		const qui = page.url.pathname;
		return percorso === '/' ? qui === '/' : qui === percorso || qui.startsWith(`${percorso}/`);
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Iscrizioni – Amici del Beholder</title>
</svelte:head>

<header class="testata">
	<div class="riga">
		<a class="marchio" href={resolve('/')}>Amici del Beholder</a>
		{#if data.organizzatore}
			<nav aria-label="Menu degli organizzatori">
				<a
					href={resolve('/organizzatori')}
					aria-current={attuale('/organizzatori') ? 'page' : undefined}
				>
					Eventi
				</a>
				{#if data.organizzatore.ruolo === 'Amministratore'}
					<a
						href={resolve('/amministrazione/stato')}
						aria-current={attuale('/amministrazione') ? 'page' : undefined}
					>
						Stato
					</a>
				{/if}
				<span class="chi" title={data.organizzatore.email}>{data.organizzatore.nome}</span>
				<form method="POST" action={resolve('/esci')}>
					<button type="submit" class="secondario esci">Esci</button>
				</form>
			</nav>
		{:else}
			<a class="tenue accesso" href={resolve('/accesso')}>Organizzatori</a>
		{/if}
	</div>
</header>

<main>
	{@render children()}
</main>

<footer class="tenue">
	<p>Gruppo informale Amici del Beholder, Cremona · <a href={resolve('/privacy')}>Privacy</a></p>
</footer>

<style>
	.testata {
		background: var(--foglio);
		border-bottom: 3px solid var(--inchiostro);
		padding: 0.75rem 1rem;
	}

	.riga {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		max-width: 48rem;
		margin: 0 auto;
	}

	.marchio {
		font-size: 1.25rem;
		font-weight: 800;
		text-decoration: none;
		color: var(--inchiostro);
	}

	nav {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	nav a {
		font-weight: 600;
		text-decoration: none;
	}

	nav a[aria-current='page'] {
		text-decoration: underline;
		text-decoration-thickness: 2px;
	}

	.chi {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 10rem;
	}

	.esci {
		min-height: 2.25rem;
		padding: 0.25rem 0.75rem;
	}

	.accesso {
		font-size: 0.9375rem;
		text-decoration: none;
	}

	main {
		max-width: 48rem;
		margin: 0 auto;
		padding: 1.5rem 1rem 3rem;
	}

	footer {
		max-width: 48rem;
		margin: 0 auto;
		padding: 0 1rem 2rem;
		font-size: 0.875rem;
	}
</style>
