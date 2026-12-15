<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.png';
	import insegna from '#lib/assets/tema/insegna.webp';
	import insegnaPc from '#lib/assets/tema/insegna-pc.webp';
	import logo from '#lib/assets/tema/logo.webp';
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
	<!-- L'insegna della locanda, appesa alla parete: è anche il link alla pagina iniziale -->
	<a class="insegna" href={resolve('/')}>
		<picture>
			<source media="(min-width: 48rem)" srcset={insegnaPc} />
			<img class="tavola" src={insegna} alt="" width="1100" height="787" />
		</picture>
		<span class="scritta">
			<img class="logo" src={logo} alt="" width="512" height="512" />
			<span class="nomi">
				<span class="nome">Amici del Beholder</span>
				<span class="motto">Iscrizioni agli eventi</span>
			</span>
		</span>
	</a>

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
		<nav aria-label="Accesso">
			<a class="accesso" href={resolve('/accesso')}>Organizzatori</a>
		</nav>
	{/if}
</header>

<main>
	{@render children()}
</main>

<footer class="tenue">
	<p>Gruppo informale Amici del Beholder, Cremona · <a href={resolve('/privacy')}>Privacy</a></p>
</footer>

<style>
	.testata,
	main,
	footer {
		max-width: calc(720px + 2rem);
		margin: 0 auto;
		padding-left: 1rem;
		padding-right: 1rem;
	}

	/*
	 * L'insegna: immagine 1100×787 con la staffa a sinistra; sulla tavola stanno logo e nome.
	 * Le misure interne sono in cqw (centesimi della larghezza dell'insegna), così logo e
	 * scritta crescono con l'insegna. Sul telefono la staffa tocca il bordo dello schermo,
	 * sul PC il montante di sinistra della parete.
	 */
	.insegna {
		position: relative;
		display: block;
		container-type: inline-size;
		width: min(calc(100vw - 2.5rem), 700px);
		margin: 0.375rem 0 0 -1rem;
		color: #f3e2bd;
		text-decoration: none;
	}

	.insegna:hover {
		color: #fff1cf;
	}

	.insegna:focus-visible {
		outline-offset: -0.5rem;
	}

	.tavola {
		display: block;
		width: 100%;
		height: auto;
		filter: drop-shadow(0 10px 10px rgba(0, 0, 0, 0.55));
	}

	.scritta {
		position: absolute;
		left: 14.86%;
		top: 54.4%;
		width: 71.4%;
		height: 39.2%;
		display: flex;
		align-items: center;
		gap: 2.9cqw;
	}

	.logo {
		flex: none;
		width: 22.9cqw;
		height: 22.9cqw;
		filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.6));
	}

	.nomi {
		display: grid;
		gap: 1.5cqw;
		min-width: 0;
	}

	.nome {
		font-family: var(--titoli);
		font-size: 6.6cqw;
		line-height: 1.02;
		text-shadow:
			0 2px 0 #1a0d05,
			0 0 6px rgba(0, 0, 0, 0.6);
	}

	.motto {
		font-size: max(0.625rem, 2.7cqw);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #ead6b0;
		text-shadow: 0 1px 0 #1a0d05;
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem 1rem;
		margin: 0.25rem 0 0;
		text-shadow: 0 1px 0 #1c1009;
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
		padding: 0.25rem 0.875rem;
	}

	.accesso {
		font-size: 0.9375rem;
		text-decoration: underline;
	}

	main {
		padding-top: 0.5rem;
		padding-bottom: 2.5rem;
	}

	footer {
		padding-bottom: 2rem;
		font-size: 0.875rem;
		text-align: center;
		text-shadow: 0 1px 0 #1c1009;
	}

	@media (min-width: 48rem) {
		.insegna {
			width: 700px;
			margin-left: -22px;
			margin-top: 0.75rem;
		}

		nav {
			margin-top: -0.25rem;
		}
	}
</style>
