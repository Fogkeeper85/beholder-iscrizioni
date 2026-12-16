/**
 * Tavoli (F4, § 8 delle istruzioni): per ogni evento gli organizzatori definiscono i tavoli
 * (nome, master, posti, fascia d'età consigliata); l'app propone l'assegnazione di chi ha il
 * posto SOLO per età, gli organizzatori la correggono a mano, e ne escono le liste per tavolo.
 * Il tavolo si comunica solo all'ingresso: nessuna email.
 *
 * Elenco "Tavoli" (Title, Evento, Master, Posti, EtaMinima, EtaMassima, Note) e colonna di
 * ricerca "Tavolo" in "Iscrizioni". Le scritture avvengono nella fila dell'evento, come le
 * conferme. Nei log solo codici e id.
 */
import { ELENCHI } from '../elenchi/colonne';
import { aggiornaRiga, cancellaRiga, creaRiga, righe, type Riga } from '../elenchi/elenchi';
import type { Evento } from '../eventi/eventi';
import { iscrizioniEvento, occupaPosto, type Iscrizione } from '../iscrizioni/iscrizioni';
import { etaAllEvento } from '../iscrizioni/registro';
import { inSequenza } from '../iscrizioni/sequenza';

export interface Tavolo {
	id: string;
	nome: string;
	master: string;
	posti: number;
	/** null = nessun limite. */
	etaMinima: number | null;
	etaMassima: number | null;
	note: string;
}

export interface DatiTavolo {
	nome: string;
	master: string;
	posti: number;
	etaMinima: number | null;
	etaMassima: number | null;
	note: string;
}

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore.trim() : '';
}

function numero(valore: unknown): number | null {
	return typeof valore === 'number' && Number.isFinite(valore) ? valore : null;
}

function daRiga({ id, campi }: Riga): Tavolo {
	return {
		id,
		nome: testo(campi.Title),
		master: testo(campi.Master),
		posti: numero(campi.Posti) ?? 0,
		etaMinima: numero(campi.EtaMinima),
		etaMassima: numero(campi.EtaMassima),
		note: testo(campi.Note)
	};
}

/**
 * I tavoli di un evento in ordine di età: prima i più piccoli (età minima, poi massima), in fondo
 * quelli senza fascia, che fanno da riserva per chi non entra altrove.
 */
export async function tavoliEvento(eventoId: string): Promise<Tavolo[]> {
	const trovati = (
		await righe(ELENCHI.tavoli, { filtro: `fields/EventoLookupId eq ${Number(eventoId)}` })
	).map(daRiga);
	return ordinaTavoli(trovati);
}

export function ordinaTavoli(tavoli: readonly Tavolo[]): Tavolo[] {
	const senzaFascia = (t: Tavolo) => (t.etaMinima === null && t.etaMassima === null ? 1 : 0);
	return [...tavoli].sort(
		(a, b) =>
			senzaFascia(a) - senzaFascia(b) ||
			(a.etaMinima ?? -1) - (b.etaMinima ?? -1) ||
			(a.etaMassima ?? 999) - (b.etaMassima ?? 999) ||
			a.nome.localeCompare(b.nome, 'it')
	);
}

// --- Modulo del tavolo ------------------------------------------------------------------------

export type ErroriTavolo = Partial<Record<keyof DatiTavolo, string>>;

export interface ValoriTavolo {
	nome: string;
	master: string;
	posti: string;
	etaMinima: string;
	etaMassima: string;
	note: string;
}

export function valoriDa(form: FormData): ValoriTavolo {
	const campo = (nome: string) => {
		const v = form.get(nome);
		return typeof v === 'string' ? v.trim() : '';
	};
	return {
		nome: campo('nome'),
		master: campo('master'),
		posti: campo('posti'),
		etaMinima: campo('etaMinima'),
		etaMassima: campo('etaMassima'),
		note: campo('note')
	};
}

/** Controlla i valori del modulo; restituisce i dati o gli errori per campo. */
export function validaTavolo(
	valori: ValoriTavolo
): { ok: true; dati: DatiTavolo } | { ok: false; errori: ErroriTavolo } {
	const errori: ErroriTavolo = {};
	if (!valori.nome) errori.nome = 'Scrivi il nome del tavolo.';
	else if (valori.nome.length > 100) errori.nome = 'Al massimo 100 caratteri.';
	if (valori.master.length > 100) errori.master = 'Al massimo 100 caratteri.';
	if (valori.note.length > 255) errori.note = 'Al massimo 255 caratteri.';
	const intero = (testo: string, minimo: number, massimo: number) => {
		if (!/^\d+$/.test(testo)) return null;
		const n = Number(testo);
		return n >= minimo && n <= massimo ? n : null;
	};
	const posti = intero(valori.posti, 1, 50);
	if (posti === null) errori.posti = 'Un numero da 1 a 50.';
	const etaMinima = valori.etaMinima ? intero(valori.etaMinima, 0, 120) : null;
	if (valori.etaMinima && etaMinima === null) errori.etaMinima = 'Un numero da 0 a 120.';
	const etaMassima = valori.etaMassima ? intero(valori.etaMassima, 0, 120) : null;
	if (valori.etaMassima && etaMassima === null) errori.etaMassima = 'Un numero da 0 a 120.';
	if (etaMinima !== null && etaMassima !== null && etaMassima < etaMinima) {
		errori.etaMassima = "Non può essere minore dell'età minima.";
	}
	if (Object.keys(errori).length > 0) return { ok: false, errori };
	return {
		ok: true,
		dati: {
			nome: valori.nome,
			master: valori.master,
			posti: posti as number,
			etaMinima,
			etaMassima,
			note: valori.note
		}
	};
}

function colonne(dati: DatiTavolo) {
	return {
		Title: dati.nome,
		Master: dati.master,
		Posti: dati.posti,
		EtaMinima: dati.etaMinima,
		EtaMassima: dati.etaMassima,
		Note: dati.note
	};
}

export async function creaTavolo(evento: Evento, dati: DatiTavolo): Promise<Tavolo> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const creata = await creaRiga(ELENCHI.tavoli, {
			...colonne(dati),
			EventoLookupId: Number(evento.id)
		});
		console.log(`[tavoli] Evento ${evento.id}: tavolo ${creata.id} creato.`);
		return daRiga(creata);
	});
}

export async function aggiornaTavolo(
	evento: Evento,
	id: string,
	dati: DatiTavolo
): Promise<boolean> {
	return inSequenza(`evento-${evento.id}`, async () => {
		if (!(await tavoliEvento(evento.id)).some((t) => t.id === id)) return false;
		await aggiornaRiga(ELENCHI.tavoli, id, colonne(dati));
		return true;
	});
}

/** Toglie il tavolo a chi ci era seduto, poi lo cancella. */
export async function cancellaTavolo(evento: Evento, id: string): Promise<boolean> {
	return inSequenza(`evento-${evento.id}`, async () => {
		if (!(await tavoliEvento(evento.id)).some((t) => t.id === id)) return false;
		for (const i of await iscrizioniEvento(evento.id)) {
			if (i.tavoloId === id) await aggiornaRiga(ELENCHI.iscrizioni, i.id, { TavoloLookupId: null });
		}
		await cancellaRiga(ELENCHI.tavoli, id);
		console.log(`[tavoli] Evento ${evento.id}: tavolo ${id} cancellato.`);
		return true;
	});
}

// --- Assegnazione -----------------------------------------------------------------------------

/** Chi va ai tavoli: chi ha il posto (vedi `occupaPosto`). */
export function partecipanti(iscrizioni: readonly Iscrizione[]): Iscrizione[] {
	return iscrizioni.filter(occupaPosto);
}

/** L'età sta nella fascia del tavolo (estremi compresi; un estremo vuoto non limita). */
export function etaNellaFascia(eta: number | null, tavolo: Tavolo): boolean {
	if (eta === null) return tavolo.etaMinima === null && tavolo.etaMassima === null;
	return (
		(tavolo.etaMinima === null || eta >= tavolo.etaMinima) &&
		(tavolo.etaMassima === null || eta <= tavolo.etaMassima)
	);
}

export interface Proposta {
	/** id iscrizione → id tavolo, solo per chi viene assegnato adesso. */
	assegnazioni: Map<string, string>;
	/** Chi resta senza tavolo: nessun tavolo della sua età con posti liberi. */
	senzaPosto: string[];
}

/**
 * Proposta solo per età (§ 8): chi non ha ancora un tavolo, dal più giovane al più grande (per
 * data di nascita), va al primo tavolo (vedi `ordinaTavoli`: i senza fascia per ultimi) che ha la
 * sua età nella fascia e un posto libero. Chi ha già un tavolo resta dov'è (le correzioni a mano non si perdono).
 */
export function proponiAssegnazione(
	evento: Evento,
	tavoli: readonly Tavolo[],
	iscrizioni: readonly Iscrizione[]
): Proposta {
	const ordinati = ordinaTavoli(tavoli);
	const occupati = new Map(ordinati.map((t) => [t.id, 0]));
	const chi = partecipanti(iscrizioni);
	for (const i of chi) {
		if (i.tavoloId && occupati.has(i.tavoloId)) {
			occupati.set(i.tavoloId, (occupati.get(i.tavoloId) ?? 0) + 1);
		}
	}
	const daAssegnare = chi
		.filter((i) => !i.tavoloId || !occupati.has(i.tavoloId))
		// Dal più giovane: data di nascita più recente prima; senza data in fondo
		.sort((a, b) => (b.dataNascita ?? '').localeCompare(a.dataNascita ?? ''));
	const assegnazioni = new Map<string, string>();
	const senzaPosto: string[] = [];
	for (const i of daAssegnare) {
		const eta = etaAllEvento(i, evento);
		const tavolo = ordinati.find(
			(t) => etaNellaFascia(eta, t) && (occupati.get(t.id) ?? 0) < t.posti
		);
		if (!tavolo) {
			senzaPosto.push(i.id);
			continue;
		}
		assegnazioni.set(i.id, tavolo.id);
		occupati.set(tavolo.id, (occupati.get(tavolo.id) ?? 0) + 1);
	}
	return { assegnazioni, senzaPosto };
}

/** Applica la proposta: scrive il tavolo a chi non l'aveva. Restituisce quanti assegnati e quanti no. */
export async function assegnaAutomaticamente(
	evento: Evento,
	operatore: string
): Promise<{ assegnati: number; senzaPosto: number }> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const [tavoli, iscrizioni] = await Promise.all([
			tavoliEvento(evento.id),
			iscrizioniEvento(evento.id)
		]);
		const { assegnazioni, senzaPosto } = proponiAssegnazione(evento, tavoli, iscrizioni);
		for (const [id, tavolo] of assegnazioni) {
			await aggiornaRiga(ELENCHI.iscrizioni, id, {
				TavoloLookupId: Number(tavolo),
				OperatoreModifica: operatore
			});
		}
		console.log(
			`[tavoli] Evento ${evento.id}: ${assegnazioni.size} assegnati, ${senzaPosto.length} senza tavolo.`
		);
		return { assegnati: assegnazioni.size, senzaPosto: senzaPosto.length };
	});
}

/** Toglie il tavolo a tutti, per ricominciare. Restituisce quanti ne ha tolti. */
export async function togliTutti(evento: Evento, operatore: string): Promise<number> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const seduti = (await iscrizioniEvento(evento.id)).filter((i) => i.tavoloId);
		for (const i of seduti) {
			await aggiornaRiga(ELENCHI.iscrizioni, i.id, {
				TavoloLookupId: null,
				OperatoreModifica: operatore
			});
		}
		return seduti.length;
	});
}

export type EsitoSposta =
	'fatto' | 'non trovata' | 'tavolo non trovato' | 'tavolo pieno' | 'senza posto';

/** Correzione a mano: mette un partecipante a un tavolo (o lo toglie, con null). */
export async function sposta(
	evento: Evento,
	iscrizioneId: string,
	tavoloId: string | null,
	operatore: string
): Promise<EsitoSposta> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const [tavoli, iscrizioni] = await Promise.all([
			tavoliEvento(evento.id),
			iscrizioniEvento(evento.id)
		]);
		const iscrizione = iscrizioni.find((i) => i.id === iscrizioneId);
		if (!iscrizione) return 'non trovata';
		if (!occupaPosto(iscrizione)) return 'senza posto';
		if (tavoloId !== null) {
			const tavolo = tavoli.find((t) => t.id === tavoloId);
			if (!tavolo) return 'tavolo non trovato';
			const seduti = partecipanti(iscrizioni).filter(
				(i) => i.tavoloId === tavoloId && i.id !== iscrizioneId
			).length;
			if (seduti >= tavolo.posti) return 'tavolo pieno';
		}
		await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, {
			TavoloLookupId: tavoloId === null ? null : Number(tavoloId),
			OperatoreModifica: operatore
		});
		console.log(
			`[tavoli] ${iscrizione.codice} (riga ${iscrizione.id}): ${tavoloId === null ? 'senza tavolo' : `tavolo ${tavoloId}`}.`
		);
		return 'fatto';
	});
}
