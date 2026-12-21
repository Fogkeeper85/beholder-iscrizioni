<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.png';
	import insegna from '#lib/assets/tema/insegna.webp';
	import insegnaPc from '#lib/assets/tema/insegna-pc.webp';
	import logo from '#lib/assets/tema/logo.webp';
	import { onMount } from 'svelte';
	import { afterNavigate, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Segnale per i test end-to-end: la pagina è idratata e i moduli rispondono. Prima di questo
	// momento un campo riempito può essere rimesso al valore del server dall'idratazione.
	onMount(() => {
		document.documentElement.dataset.pronto = '';
	});

	// Con "indietro" verso una pagina che rimanda altrove (#lib/rimandi.ts: evento o iscrizione
	// che non ci sono più) SvelteKit mostra la pagina di arrivo ma lascia nella barra l'indirizzo
	// di partenza: lo si allinea, così ricaricare o condividere porta alla pagina vista.
	afterNavigate(({ type }) => {
		if (type === 'popstate' && location.href !== page.url.href) {
			// L'indirizzo è quello della pagina appena caricata da SvelteKit, già risolto
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			void replaceState(page.url.href, page.state);
		}
	});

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

	<!-- Le voci del menu: targhe di legno in fila, centrate sotto l'insegna -->
	{#if data.organizzatore}
		<nav class="menu" aria-label="Menu degli organizzatori">
			<ul class="targhe">
				<li>
					<a
						class="pulsante targa"
						href={resolve('/organizzatori')}
						aria-current={attuale('/organizzatori') ? 'page' : undefined}
					>
						Eventi
					</a>
				</li>
				{#if data.organizzatore.ruolo === 'Amministratore'}
					<li>
						<a
							class="pulsante targa"
							href={resolve('/amministrazione/stato')}
							aria-current={attuale('/amministrazione') ? 'page' : undefined}
						>
							Stato
						</a>
					</li>
				{/if}
				<li>
					<form method="POST" action={resolve('/esci')}>
						<button type="submit" class="targa">Esci</button>
					</form>
				</li>
			</ul>
			<p class="chi">
				Hai fatto l'accesso come
				<strong title={data.organizzatore.email}>{data.organizzatore.nome}</strong>.
			</p>
		</nav>
	{:else}
		<nav class="menu" aria-label="Accesso">
			<a
				class="pulsante targa"
				href={resolve('/accesso')}
				aria-current={attuale('/accesso') ? 'page' : undefined}
			>
				Organizzatori
			</a>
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
	 * scritta crescono con l'insegna. La tavola sta sullo stesso asse di menu, titolo e
	 * pergamene, cioè al centro del pannello centrale della parete.
	 */
	.insegna {
		position: relative;
		display: block;
		container-type: inline-size;
		width: min(calc(100vw - 2.5rem), 700px);
		margin: 0.375rem auto 0;
		/* la tavola è un filo a destra del centro dell'immagine (50,36%): la si riporta in asse */
		translate: -0.36% 0;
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

	/* Menu: una fila di targhe tutte uguali, centrata sotto l'insegna e sopra il titolo */
	.menu {
		display: grid;
		justify-items: center;
		gap: 0.5rem;
		margin: 0.75rem 0 1.25rem;
	}

	.targhe {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.625rem;
	}

	.targhe form {
		margin: 0;
	}

	.targa {
		min-width: 6.5rem;
		min-height: 2.75rem;
		padding: 0.375rem 1.125rem;
		font-size: 0.9375rem;
	}

	/* La pagina in cui si è: bordo dorato e sottolineatura (non solo il colore) */
	.targa[aria-current='page'] {
		border-color: #e9b85a;
		color: #fff1cf;
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 0.2em;
	}

	.chi {
		margin: 0;
		max-width: 100%;
		font-size: 0.875rem;
		text-align: center;
		color: var(--testo-tenue);
		text-shadow: 0 1px 0 #1c1009;
		overflow-wrap: anywhere;
	}

	.chi strong {
		color: var(--testo);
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
			margin-top: 0.75rem;
		}
	}
</style>
