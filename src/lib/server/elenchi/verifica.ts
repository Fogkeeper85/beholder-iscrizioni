/**
 * Verifica all'avvio che gli elenchi SharePoint abbiano tutte le colonne che l'app usa
 * (§ 4.2) e, per le colonne a scelta, tutti i valori che l'app scrive (stati, percorsi e le
 * opzioni delle domande a scelta di `campi.ts`). L'esito resta in memoria per la pagina di
 * stato e si può ripetere a mano.
 */
import { CAMPI, PERCORSO_IN_SHAREPOINT } from '#lib/modulo/campi.ts';
import { ErroreGraph } from '../graph/client';
import { ErroreConfigurazione } from '../graph/token';
import { colonne } from './elenchi';
import { COLONNE_ATTESE, ELENCHI, STATI_EVENTO, STATI_ISCRIZIONE } from './colonne';

export interface EsitoVerifica {
	/** Quando è stata fatta. */
	quando: Date;
	/** Elenco → colonne mancanti (solo gli elenchi con problemi). */
	mancanti: Record<string, string[]>;
	/** Elenco → colonna a scelta → valori che l'app usa e che la colonna non ha. */
	scelteMancanti: Record<string, Record<string, string[]>>;
	/** Elenchi non raggiungibili, con il motivo (senza dati personali). */
	errori: Record<string, string>;
	/** Vero se tutto è a posto. */
	ok: boolean;
}

/** Valori che l'app scrive nelle colonne a scelta, per elenco e colonna. */
export function scelteAttese(): Record<string, Record<string, readonly string[]>> {
	const iscrizioni: Record<string, string[]> = {
		Stato: [...STATI_ISCRIZIONE],
		Percorso: Object.values(PERCORSO_IN_SHAREPOINT)
	};
	for (const campo of CAMPI) {
		if (campo.tipo !== 'scelta' || !campo.colonna) continue;
		const valori = new Set(iscrizioni[campo.colonna] ?? []);
		for (const uso of Object.values(campo.usi)) uso.opzioni?.forEach((o) => valori.add(o));
		iscrizioni[campo.colonna] = [...valori];
	}
	return {
		[ELENCHI.eventi]: { Stato: STATI_EVENTO },
		[ELENCHI.iscrizioni]: iscrizioni
	};
}

let ultimoEsito: EsitoVerifica | null = null;

function descriviErrore(errore: unknown): string {
	if (errore instanceof ErroreGraph) return `${errore.stato} ${errore.codice}`;
	if (errore instanceof ErroreConfigurazione) return errore.message;
	return errore instanceof Error ? errore.message : String(errore);
}

/** Confronta colonne e scelte attese con quelle presenti. */
export async function verificaColonne(): Promise<EsitoVerifica> {
	const esito: EsitoVerifica = {
		quando: new Date(),
		mancanti: {},
		scelteMancanti: {},
		errori: {},
		ok: true
	};
	const attese = scelteAttese();
	for (const [elenco, nomi] of Object.entries(COLONNE_ATTESE)) {
		try {
			const presenti = new Map((await colonne(elenco)).map((c) => [c.nome, c]));
			const mancanti = nomi.filter((nome) => !presenti.has(nome));
			if (mancanti.length > 0) {
				esito.mancanti[elenco] = mancanti;
				esito.ok = false;
			}
			// Si controllano solo le colonne che in SharePoint sono davvero "a scelta"
			for (const [nome, valori] of Object.entries(attese[elenco] ?? {})) {
				const scelte = presenti.get(nome)?.scelte;
				if (!scelte) continue;
				const assenti = valori.filter((v) => !scelte.includes(v));
				if (assenti.length > 0) {
					esito.scelteMancanti[elenco] = { ...esito.scelteMancanti[elenco], [nome]: assenti };
					esito.ok = false;
				}
			}
		} catch (errore) {
			esito.errori[elenco] = descriviErrore(errore);
			esito.ok = false;
		}
	}
	ultimoEsito = esito;
	return esito;
}

/** L'esito dell'ultima verifica, per la pagina di stato. */
export function ultimaVerifica(): EsitoVerifica | null {
	return ultimoEsito;
}

/** Righe di log per un esito, senza dati personali. */
export function descriviVerifica(esito: EsitoVerifica): string[] {
	const righe: string[] = [];
	for (const [elenco, mancanti] of Object.entries(esito.mancanti)) {
		righe.push(`[elenchi] In "${elenco}" mancano le colonne: ${mancanti.join(', ')}.`);
	}
	for (const [elenco, perColonna] of Object.entries(esito.scelteMancanti)) {
		for (const [colonna, valori] of Object.entries(perColonna)) {
			righe.push(
				`[elenchi] In "${elenco}" la colonna a scelta "${colonna}" non ha i valori: ${valori.map((v) => `«${v}»`).join(', ')}.`
			);
		}
	}
	for (const [elenco, errore] of Object.entries(esito.errori)) {
		righe.push(`[elenchi] Elenco "${elenco}" non raggiungibile: ${errore}.`);
	}
	if (esito.ok) righe.push('[elenchi] Colonne degli elenchi SharePoint verificate: tutto a posto.');
	return righe;
}
