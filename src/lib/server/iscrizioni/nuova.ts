/**
 * Dal modulo compilato all'iscrizione registrata (§ 6.2, punto 1): doppione, riga "In attesa
 * di conferma" in SharePoint, email con il link. Se l'email non parte la riga si toglie, così
 * chi compila può riprovare senza trovarsi "già iscritto".
 */
import type { Percorso } from '#lib/modulo/campi.ts';
import { avvisa } from '../avvisi';
import { categoriaEvento, inviaEmail } from '../email/invio';
import { emailLinkConferma } from '../email/testi';
import type { Evento } from '../eventi/eventi';
import type { Campi } from '../elenchi/elenchi';
import {
	annullaCreazione,
	creaIscrizione,
	iscrizioniEvento,
	trovaDoppione,
	type Iscrizione
} from './iscrizioni';

export interface DatiNuovaIscrizione {
	evento: Evento;
	percorso: Percorso;
	dataNascita: string;
	/** Valori del modulo tradotti nelle colonne (`aColonne`). */
	colonne: Campi;
	/** Indirizzo pubblico dell'app, senza barra finale (vedi `indirizzoPubblico`). */
	indirizzo: string;
	/** Host da cui l'app è raggiunta, per l'avviso nelle email. */
	hostApp: string;
}

export type EsitoNuovaIscrizione =
	| { esito: 'registrata'; iscrizione: Iscrizione }
	| { esito: 'doppione' }
	| { esito: 'email-fallita' };

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore : '';
}

/** Link della pagina di conferma per un codice. */
export function linkConferma(indirizzo: string, codice: string): string {
	return `${indirizzo}/conferma/${codice}`;
}

export async function registraIscrizione(dati: DatiNuovaIscrizione): Promise<EsitoNuovaIscrizione> {
	const { evento, percorso, colonne } = dati;
	const esistenti = await iscrizioniEvento(evento.id);
	const doppione = trovaDoppione(esistenti, {
		nome: testo(colonne.NomePartecipante),
		cognome: testo(colonne.CognomePartecipante),
		dataNascita: dati.dataNascita
	});
	if (doppione) return { esito: 'doppione' };

	const iscrizione = await creaIscrizione({
		eventoId: evento.id,
		percorso,
		dataNascita: dati.dataNascita,
		colonne
	});

	// A e B: scrive il genitore; D: l'adulto stesso
	const destinatario =
		percorso === 'D' ? testo(colonne.EmailRagazzo) : testo(colonne.EmailGenitore);
	const nomeDestinatario =
		percorso === 'D' ? testo(colonne.NomePartecipante) : testo(colonne.NomeGenitore);
	const { oggetto, html } = emailLinkConferma({
		percorso,
		evento,
		codice: iscrizione.codice,
		link: linkConferma(dati.indirizzo, iscrizione.codice),
		hostApp: dati.hostApp,
		nomePartecipante: iscrizione.nomePartecipante,
		cognomePartecipante: iscrizione.cognomePartecipante,
		nomeDestinatario
	});

	try {
		await inviaEmail({ a: [destinatario], oggetto, html, categoria: categoriaEvento(evento.slug) });
	} catch (errore) {
		await avvisa(
			'email',
			`Email con il link per ${iscrizione.codice} non inviata (${errore instanceof Error ? errore.message : String(errore)}): l'iscrizione è stata tolta e chi compilava ha visto l'errore.`
		);
		await annullaCreazione(iscrizione).catch((e: unknown) =>
			console.log(
				`[iscrizioni] Riga ${iscrizione.id} (${iscrizione.codice}) non tolta: ${e instanceof Error ? e.message : String(e)}`
			)
		);
		return { esito: 'email-fallita' };
	}

	console.log(
		`[iscrizioni] Nuova iscrizione ${iscrizione.codice} (riga ${iscrizione.id}, evento ${evento.id}, percorso ${percorso}): email inviata.`
	);
	return { esito: 'registrata', iscrizione };
}
