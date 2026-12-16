/**
 * Presenze il giorno dell'evento (F3.3, § 7): l'elenco di chi ha il posto, in ordine
 * alfabetico, con quello che serve all'ingresso (età, uscita a fine evento, cellulare, foto e
 * video), e il segno "presente" nella colonna Presente. Nei log solo codici e id.
 */
import { DA_SOLO, FOTO_ADULTO, FOTO_MINORE, RITIRO } from '#lib/modulo/campi.ts';
import { ELENCHI } from '../elenchi/colonne';
import { aggiornaRiga } from '../elenchi/elenchi';
import type { Evento } from '../eventi/eventi';
import { iscrizioniEvento, occupaPosto, type Iscrizione } from './iscrizioni';
import { etaAllEvento } from './registro';

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore.trim() : '';
}

/** Foto e video in breve; `no` = nessuna immagine pubblicata in cui compare. */
export function fotoInBreve(valore: string): { testo: string; no: boolean } {
	const indice = Math.max(
		(FOTO_MINORE as readonly string[]).indexOf(valore),
		(FOTO_ADULTO as readonly string[]).indexOf(valore)
	);
	if (indice === 0) return { testo: 'sì, anche sito e social', no: false };
	if (indice === 1) return { testo: 'solo archivio interno', no: false };
	if (indice === 2) return { testo: 'no', no: true };
	return { testo: valore || 'non indicato', no: false };
}

/** Come esce a fine evento: da solo, o chi lo ritira (la persona delegata o il genitore). */
export function uscitaDi(iscrizione: Iscrizione): string {
	if (iscrizione.percorso === 'D') return '';
	const { campi } = iscrizione;
	const fine = testo(campi.FineEvento);
	if (fine === DA_SOLO) return 'torna a casa da solo/a';
	if (fine === RITIRO) {
		const delegato = testo(campi.Delegato);
		const genitore = `${testo(campi.NomeGenitore)} ${testo(campi.CognomeGenitore)}`.trim();
		if (delegato) return `lo/la ritira ${delegato} (delegato/a)`;
		return genitore ? `lo/la ritira il genitore, ${genitore}` : 'lo/la ritira il genitore';
	}
	return fine || 'non indicato';
}

export interface VocePresenza {
	id: string;
	nome: string;
	eta: number | null;
	presente: boolean;
	/** "Da verificare" con il posto tenuto: all'ingresso conviene saperlo. */
	daVerificare: boolean;
	uscita: string;
	/** Cellulare del genitore (A, B) o del partecipante adulto (D). */
	telefono: string;
	foto: { testo: string; no: boolean };
}

const confronto = new Intl.Collator('it', { sensitivity: 'base' });

/** Chi ha il posto (vedi `occupaPosto`), in ordine di cognome e nome. */
export function vociPresenze(evento: Evento, iscrizioni: readonly Iscrizione[]): VocePresenza[] {
	return iscrizioni
		.filter(occupaPosto)
		.sort(
			(a, b) =>
				confronto.compare(a.cognomePartecipante, b.cognomePartecipante) ||
				confronto.compare(a.nomePartecipante, b.nomePartecipante)
		)
		.map((i) => ({
			id: i.id,
			nome: `${i.nomePartecipante} ${i.cognomePartecipante}`.trim() || '(senza nome)',
			eta: etaAllEvento(i, evento),
			presente: i.presente,
			daVerificare: i.stato === 'Da verificare',
			uscita: uscitaDi(i),
			telefono: testo(i.percorso === 'D' ? i.campi.Cellulare : i.campi.CellGenitore),
			foto: fotoInBreve(testo(i.campi.FotoVideo))
		}));
}

export type EsitoPresenza = 'fatto' | 'non trovata' | 'senza posto';

/** Segna (o toglie) la presenza; solo per chi ha il posto. */
export async function segnaPresenza(
	evento: Evento,
	id: string,
	presente: boolean,
	operatore: string
): Promise<EsitoPresenza> {
	const iscrizione = (await iscrizioniEvento(evento.id)).find((i) => i.id === id);
	if (!iscrizione) return 'non trovata';
	if (!occupaPosto(iscrizione)) return 'senza posto';
	await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, {
		Presente: presente,
		OperatoreModifica: operatore
	});
	console.log(
		`[presenze] ${iscrizione.codice} (riga ${iscrizione.id}): ${presente ? 'presente' : 'tolta la presenza'}.`
	);
	return 'fatto';
}
