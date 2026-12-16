<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import ModuloTavolo from '#lib/components/ModuloTavolo.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const VUOTO = { nome: '', master: '', posti: '6', etaMinima: '', etaMassima: '', note: '' };

	function fascia(minima: number | null, massima: number | null): string {
		if (minima === null && massima === null) return 'tutte le età';
		if (massima === null) return `da ${minima} anni`;
		if (minima === null) return `fino a ${massima} anni`;
		return `${minima}–${massima} anni`;
	}

	function valoriDi(t: (typeof data.tavoli)[number]) {
		return {
			nome: t.nome,
			master: t.master,
			posti: String(t.posti),
			etaMinima: t.etaMinima === null ? '' : String(t.etaMinima),
			etaMassima: t.etaMassima === null ? '' : String(t.etaMassima),
			note: t.note
		};
	}

	const seduti = $derived(data.totale - data.senzaTavolo.length);
</script>

<svelte:head>
	<title>Tavoli: {data.evento.nome} – Amici del Beholder</title>
</svelte:head>

<p class="indietro">
	<a href={resolve('/organizzatori/eventi/[id]', { id: data.evento.id })}>← {data.evento.nome}</a>
</p>
<h1>Tavoli</h1>

{#if form?.messaggio}
	<div class="messaggio {form.errore ? 'errore' : 'ok'}" role="status"><p>{form.messaggio}</p></div>
{/if}

<div class="foglio">
	<p class="conteggio">
		<strong>{seduti}</strong> seduti su {data.totale} con il posto · {data.senzaTavolo.length} senza tavolo
	</p>
	<div class="azioni">
		{#if data.tavoli.length > 0 && data.senzaTavolo.length > 0}
			<form method="POST" action="?/assegna" use:enhance>
				<button type="submit">Assegna per età chi non ha un tavolo</button>
			</form>
		{/if}
		{#if data.tavoli.length > 0}
			<a
				class="pulsante"
				href={resolve('/organizzatori/eventi/[id]/tavoli/liste', { id: data.evento.id })}
			>
				Liste per tavolo
			</a>
		{/if}
	</div>
	<p class="tenue">
		La proposta va per età: dal più giovane, ognuno al primo tavolo della sua età con posti liberi.
		Chi è già seduto resta dov'è. Il tavolo si comunica solo all'ingresso.
	</p>
</div>

{#snippet sposta(persona: { id: string; nome: string; eta: number | null }, attuale: string)}
	<li>
		<span class="persona">
			{persona.nome}{#if persona.eta !== null}<span class="tenue">, {persona.eta} anni</span>{/if}
		</span>
		<form method="POST" action="?/sposta" class="sposta" use:enhance>
			<input type="hidden" name="iscrizione" value={persona.id} />
			<label class="visivamente-nascosto" for="tavolo-{persona.id}">
				Tavolo per {persona.nome}
			</label>
			<select id="tavolo-{persona.id}" name="tavolo">
				{#each data.tavoli as t (t.id)}
					<option value={t.id} selected={t.id === attuale}>
						{t.nome} ({t.seduti.length}/{t.posti})
					</option>
				{/each}
				<option value="" selected={attuale === ''}>Nessun tavolo</option>
			</select>
			<button type="submit" class="secondario">Sposta</button>
		</form>
	</li>
{/snippet}

{#each data.tavoli as t (t.id)}
	<div class="foglio tavolo">
		<h2>{t.nome}</h2>
		<p class="tenue">
			{t.master ? `Master: ${t.master} · ` : ''}{fascia(t.etaMinima, t.etaMassima)} ·
			<span class:pieno={t.seduti.length > t.posti}>{t.seduti.length} su {t.posti} posti</span>
			{#if t.note}· {t.note}{/if}
		</p>
		{#if t.seduti.length === 0}
			<p>Nessuno seduto.</p>
		{:else}
			<ul class="persone">
				{#each t.seduti as persona (persona.id)}
					{@render sposta(persona, t.id)}
				{/each}
			</ul>
		{/if}
		<details open={form?.modifica?.id === t.id}>
			<summary>Modifica o cancella il tavolo</summary>
			<form method="POST" action="?/modifica" class="colonna" use:enhance>
				<input type="hidden" name="id" value={t.id} />
				<ModuloTavolo
					prefisso="tavolo-{t.id}"
					valori={form?.modifica?.id === t.id ? form.modifica.valori : valoriDi(t)}
					errori={form?.modifica?.id === t.id ? form.modifica.errori : {}}
				/>
				<p><button type="submit">Salva il tavolo</button></p>
			</form>
			<form method="POST" action="?/cancella" use:enhance>
				<input type="hidden" name="id" value={t.id} />
				<p>
					<button type="submit" class="pericoloso">Cancella il tavolo</button>
					<span class="tenue">Chi ci è seduto resta senza tavolo.</span>
				</p>
			</form>
		</details>
	</div>
{/each}

{#if data.senzaTavolo.length > 0}
	<div class="foglio">
		<h2>Senza tavolo</h2>
		<ul class="persone">
			{#each data.senzaTavolo as persona (persona.id)}
				{@render sposta(persona, '')}
			{/each}
		</ul>
	</div>
{/if}

<div class="foglio">
	<h2>Nuovo tavolo</h2>
	<form method="POST" action="?/crea" class="colonna" use:enhance>
		<ModuloTavolo
			prefisso="nuovo"
			valori={form?.nuovo?.valori ?? VUOTO}
			errori={form?.nuovo?.errori ?? {}}
		/>
		<p><button type="submit">Aggiungi il tavolo</button></p>
	</form>
</div>

{#if seduti > 0}
	<div class="foglio">
		<h2>Ricominciare</h2>
		<form method="POST" action="?/togliTutti" class="colonna" use:enhance>
			<p>Toglie tutti dai tavoli, anche le correzioni fatte a mano. I tavoli restano.</p>
			<label class="sicuro">
				<input type="checkbox" name="sicuro" value="si" required />
				Sì, togli tutti dai tavoli
			</label>
			<p><button type="submit" class="pericoloso">Togli tutti dai tavoli</button></p>
		</form>
	</div>
{/if}

<style>
	.conteggio {
		margin: 0 0 0.75rem;
		font-size: 1.125rem;
		text-align: center;
	}

	.azioni {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		justify-content: center;
		margin-bottom: 0.75rem;
	}

	.azioni form {
		margin: 0;
	}

	.pieno {
		color: var(--penna-rossa);
		font-weight: 700;
	}

	.persone {
		list-style: none;
		margin: 0 0 1rem;
		padding: 0;
	}

	.persone li {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.375rem;
		padding: 0.5rem 0;
	}

	.persone li + li {
		border-top: 1px solid var(--bordo);
	}

	.persona {
		font-weight: 700;
	}

	.sposta {
		display: flex;
		gap: 0.5rem;
		margin: 0;
	}

	.sposta select {
		flex: 1;
		min-width: 0;
	}

	details summary {
		cursor: pointer;
		font-weight: 600;
		color: var(--inchiostro);
		margin-bottom: 0.75rem;
	}

	/* Casella piccola accanto al testo (gli input sono larghi al 100% in app.css) */
	.sicuro {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		min-height: 2.75rem;
		font-weight: 600;
	}

	.sicuro input {
		flex: none;
		width: 1.25rem;
		height: 1.25rem;
		min-height: 0;
		margin: 0;
		padding: 0;
	}
</style>
