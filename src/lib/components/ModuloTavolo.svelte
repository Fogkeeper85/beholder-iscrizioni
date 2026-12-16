<script lang="ts">
	/** Campi del tavolo (F4.1): li usano il modulo "Nuovo tavolo" e quello di modifica. */
	interface Valori {
		nome: string;
		master: string;
		posti: string;
		etaMinima: string;
		etaMassima: string;
		note: string;
	}

	let {
		valori,
		errori = {},
		prefisso
	}: {
		valori: Valori;
		errori?: Partial<Record<keyof Valori, string>>;
		prefisso: string;
	} = $props();
</script>

<label>
	Nome del tavolo
	<input
		name="nome"
		value={valori.nome}
		required
		maxlength="100"
		aria-invalid={Boolean(errori.nome)}
		aria-describedby={errori.nome ? `${prefisso}-errore-nome` : undefined}
	/>
	{#if errori.nome}<span class="errore-campo" id="{prefisso}-errore-nome">{errori.nome}</span>{/if}
</label>
<label>
	Master
	<input name="master" value={valori.master} maxlength="100" />
	{#if errori.master}<span class="errore-campo">{errori.master}</span>{/if}
</label>
<div class="tre">
	<label>
		Posti
		<input
			name="posti"
			type="number"
			min="1"
			max="50"
			inputmode="numeric"
			value={valori.posti}
			required
			aria-invalid={Boolean(errori.posti)}
		/>
		{#if errori.posti}<span class="errore-campo">{errori.posti}</span>{/if}
	</label>
	<label>
		Età da
		<input
			name="etaMinima"
			type="number"
			min="0"
			max="120"
			inputmode="numeric"
			value={valori.etaMinima}
			aria-invalid={Boolean(errori.etaMinima)}
		/>
		{#if errori.etaMinima}<span class="errore-campo">{errori.etaMinima}</span>{/if}
	</label>
	<label>
		Età fino a
		<input
			name="etaMassima"
			type="number"
			min="0"
			max="120"
			inputmode="numeric"
			value={valori.etaMassima}
			aria-invalid={Boolean(errori.etaMassima)}
		/>
		{#if errori.etaMassima}<span class="errore-campo">{errori.etaMassima}</span>{/if}
	</label>
</div>
<span class="aiuto">Le età vuote non limitano: un tavolo senza età fa da riserva.</span>
<label>
	Note
	<input name="note" value={valori.note} maxlength="255" />
	{#if errori.note}<span class="errore-campo">{errori.note}</span>{/if}
</label>

<style>
	.tre {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.75rem;
	}
</style>
