/**
 * Pianificatore (§ 6.2, punto 4): ogni giorno alle 9, ora italiana, dentro l'app come nel
 * doposcuola, e una volta all'avvio (le operazioni si possono ripetere senza danni).
 *
 * Per ogni evento non in bozza né archiviato:
 * 1. Aperto → Chiuso a ChiusuraIscrizioni; Chiuso → Concluso a DataFine.
 * 2. Iscrizioni senza conferma: promemoria dopo 3 giorni (una volta), "Scaduta" dopo 7 con
 *    l'email per rifarla; a evento iniziato diventano "Scaduta" senza email.
 * 3. 30 giorni dopo DataFine: cancellazione delle righe di "Iscrizioni" e delle email con la
 *    categoria dell'evento in "Posta inviata", poi evento "Archiviato".
 * Per gli eventi già archiviati: se hanno ancora iscrizioni, si cancellano con le email.
 * Dopo il giro, il controllo della scadenza del segreto client (F5.2, `segreto.ts`).
 *
 * Soglie in `configurazione.ts`. Nei log solo numeri, codici e id: nessun dato personale.
 */
import { FUSO_ORARIO } from '#lib/format.ts';
import { avvisa } from '../avvisi';
import { SOGLIE, indirizzoPubblico, origineApp } from '../configurazione';
import { categoriaEvento, inviaEmail } from '../email/invio';
import { emailLinkConferma, emailScaduta } from '../email/testi';
import { ELENCHI } from '../elenchi/colonne';
import { aggiornaRiga } from '../elenchi/elenchi';
import { elencoEventi, iscrizioniAperte, type Evento } from '../eventi/eventi';
import { destinatarioLink, iscrizioniEvento, type Iscrizione } from '../iscrizioni/iscrizioni';
import { archiviaEvento, ripulisciArchiviato } from '../iscrizioni/archiviazione';
import { linkConferma } from '../iscrizioni/nuova';
import { inSequenza } from '../iscrizioni/sequenza';
import { controllaSegreto } from '../segreto';

const GIORNO_MS = 24 * 60 * 60 * 1000;

export interface EsitoGiro {
	quando: Date;
	chiusi: number;
	conclusi: number;
	promemoria: number;
	scadute: number;
	archiviati: number;
	righeCancellate: number;
	emailCancellate: number;
	/** Problemi incontrati, senza dati personali (evento, codice, errore). */
	errori: string[];
}

export interface Indirizzi {
	/** Indirizzo pubblico per i link nelle email, senza barra finale. */
	indirizzo: string;
	/** Host dell'app, per l'avviso sulla barra del browser. */
	hostApp: string;
}

function indirizziPredefiniti(): Indirizzi {
	const origine = origineApp();
	let hostApp: string;
	try {
		hostApp = origine ? new URL(origine).host : '';
	} catch {
		hostApp = '';
	}
	return { indirizzo: indirizzoPubblico(origine), hostApp };
}

function messaggio(errore: unknown): string {
	return errore instanceof Error ? errore.message : String(errore);
}

async function prova(esito: EsitoGiro, dove: string, operazione: () => Promise<void>) {
	try {
		await operazione();
	} catch (errore) {
		esito.errori.push(`${dove}: ${messaggio(errore)}`);
	}
}

/** Iscrizioni in attesa da scadere o da ricordare, decise e scritte dentro la fila dell'evento. */
async function iscrizioniInAttesa(
	evento: Evento,
	adesso: Date
): Promise<{ scadute: Iscrizione[]; mute: number; daRicordare: Iscrizione[] }> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const inAttesa = (await iscrizioniEvento(evento.id)).filter(
			(i) => i.stato === 'In attesa di conferma' && i.dataIscrizione
		);
		const scadute: Iscrizione[] = [];
		const daRicordare: Iscrizione[] = [];
		let mute = 0;
		const iniziato = adesso >= evento.dataInizio;
		for (const iscrizione of inAttesa) {
			const passati = adesso.getTime() - (iscrizione.dataIscrizione as Date).getTime();
			if (iniziato || passati >= SOGLIE.scadenzaDopoGiorni * GIORNO_MS) {
				await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, {
					Stato: 'Scaduta',
					OperatoreModifica: 'automatico'
				});
				console.log(`[pianificatore] ${iscrizione.codice} (riga ${iscrizione.id}): Scaduta.`);
				// A evento iniziato non serve scrivere: non si potrebbe più rifare
				if (iniziato) mute++;
				else scadute.push(iscrizione);
			} else if (!iscrizione.dataPromemoria && passati >= SOGLIE.promemoriaDopoGiorni * GIORNO_MS) {
				daRicordare.push(iscrizione);
			}
		}
		return { scadute, mute, daRicordare };
	});
}

async function gestisciInAttesa(
	evento: Evento,
	adesso: Date,
	indirizzi: Indirizzi,
	esito: EsitoGiro
): Promise<void> {
	const { scadute, mute, daRicordare } = await iscrizioniInAttesa(evento, adesso);
	esito.scadute += scadute.length + mute;
	const categoria = categoriaEvento(evento.slug);
	const linkEvento =
		indirizzi.indirizzo && iscrizioniAperte(evento, adesso)
			? `${indirizzi.indirizzo}/e/${evento.slug}`
			: null;

	for (const iscrizione of scadute) {
		await prova(esito, `email di scadenza per ${iscrizione.codice}`, async () => {
			const { email, nome } = destinatarioLink(iscrizione);
			const { oggetto, html } = emailScaduta({
				percorso: iscrizione.percorso ?? 'A',
				evento,
				codice: iscrizione.codice,
				nomePartecipante: iscrizione.nomePartecipante,
				cognomePartecipante: iscrizione.cognomePartecipante,
				nomeDestinatario: nome,
				linkEvento
			});
			await inviaEmail({ a: [email], oggetto, html, categoria });
		});
	}

	if (daRicordare.length > 0 && !indirizzi.indirizzo) {
		esito.errori.push(
			`evento ${evento.id}: promemoria non inviati, manca l'indirizzo dell'app (ORIGIN o INDIRIZZO_FACCIATA)`
		);
		return;
	}
	for (const iscrizione of daRicordare) {
		await prova(esito, `promemoria per ${iscrizione.codice}`, async () => {
			const { email, nome } = destinatarioLink(iscrizione);
			const passati = adesso.getTime() - (iscrizione.dataIscrizione as Date).getTime();
			const giorniRimasti = Math.max(
				1,
				SOGLIE.scadenzaDopoGiorni - Math.floor(passati / GIORNO_MS)
			);
			const { oggetto, html } = emailLinkConferma({
				percorso: iscrizione.percorso ?? 'A',
				evento,
				codice: iscrizione.codice,
				link: linkConferma(indirizzi.indirizzo, iscrizione.codice),
				hostApp: indirizzi.hostApp,
				nomePartecipante: iscrizione.nomePartecipante,
				cognomePartecipante: iscrizione.cognomePartecipante,
				nomeDestinatario: nome,
				promemoria: { giorniRimasti }
			});
			await inviaEmail({ a: [email], oggetto, html, categoria });
			await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, {
				DataPromemoria: adesso.toISOString()
			});
			esito.promemoria++;
			console.log(
				`[pianificatore] ${iscrizione.codice} (riga ${iscrizione.id}): promemoria inviato.`
			);
		});
	}
}

/** Cancellazione a 30 giorni dalla fine: righe, email, evento archiviato (vedi archiviazione.ts). */
async function archivia(evento: Evento, esito: EsitoGiro): Promise<void> {
	const { righe, email } = await archiviaEvento(evento);
	esito.righeCancellate += righe;
	esito.emailCancellate += email;
	esito.archiviati++;
}

/** Un giro completo; ogni errore finisce nell'esito senza fermare gli altri eventi. */
export async function giroGiornaliero(
	adesso = new Date(),
	indirizzi: Indirizzi = indirizziPredefiniti()
): Promise<EsitoGiro> {
	const esito: EsitoGiro = {
		quando: adesso,
		chiusi: 0,
		conclusi: 0,
		promemoria: 0,
		scadute: 0,
		archiviati: 0,
		righeCancellate: 0,
		emailCancellate: 0,
		errori: []
	};
	let eventi: Evento[];
	try {
		eventi = await elencoEventi({ archiviati: true });
	} catch (errore) {
		esito.errori.push(`elenco degli eventi: ${messaggio(errore)}`);
		return esito;
	}

	for (const evento of eventi) {
		if (evento.stato === 'Bozza') continue;
		if (evento.stato === 'Archiviato') {
			// Rete di sicurezza: un evento archiviato non deve avere iscrizioni (vedi archiviazione.ts)
			await prova(esito, `evento archiviato ${evento.id}`, async () => {
				const resti = await ripulisciArchiviato(evento);
				if (resti) {
					esito.righeCancellate += resti.righe;
					esito.emailCancellate += resti.email;
				}
			});
			continue;
		}
		await prova(esito, `evento ${evento.id}`, async () => {
			if (evento.stato === 'Aperto' && adesso >= evento.chiusuraIscrizioni) {
				await aggiornaRiga(ELENCHI.eventi, evento.id, { Stato: 'Chiuso' });
				evento.stato = 'Chiuso';
				esito.chiusi++;
			}
			if (evento.stato === 'Chiuso' && adesso >= evento.dataFine) {
				await aggiornaRiga(ELENCHI.eventi, evento.id, { Stato: 'Concluso' });
				evento.stato = 'Concluso';
				esito.conclusi++;
			}
			const scadenzaDati = evento.dataFine.getTime() + SOGLIE.cancellazioneDopoGiorni * GIORNO_MS;
			if (evento.stato === 'Concluso' && adesso.getTime() >= scadenzaDati) {
				await archivia(evento, esito);
				return;
			}
			await gestisciInAttesa(evento, adesso, indirizzi, esito);
		});
	}
	return esito;
}

/** Riga di log di un giro. */
export function descriviGiro(esito: EsitoGiro): string {
	const parti = [
		`${esito.promemoria} promemoria`,
		`${esito.scadute} scadute`,
		`${esito.chiusi} eventi chiusi`,
		`${esito.conclusi} conclusi`,
		`${esito.archiviati} archiviati (${esito.righeCancellate} righe e ${esito.emailCancellate} email cancellate)`
	];
	const errori =
		esito.errori.length > 0 ? ` Problemi: ${esito.errori.join('; ')}.` : ' Nessun problema.';
	return `[pianificatore] Giro fatto: ${parti.join(', ')}.${errori}`;
}

/** Millisecondi da adesso alla prossima ora del pianificatore, in Italia (cambio d'ora incluso). */
export function attesaFinoAlGiro(
	adesso = new Date(),
	ora: number = SOGLIE.oraPianificatore
): number {
	const qui = Temporal.Instant.fromEpochMilliseconds(adesso.getTime()).toZonedDateTimeISO(
		FUSO_ORARIO
	);
	let prossima = qui.with({
		hour: ora,
		minute: 0,
		second: 0,
		millisecond: 0,
		microsecond: 0,
		nanosecond: 0
	});
	if (Temporal.ZonedDateTime.compare(prossima, qui) <= 0) prossima = prossima.add({ days: 1 });
	return prossima.epochMilliseconds - adesso.getTime();
}

let ultimo: EsitoGiro | null = null;
let inCorso: Promise<EsitoGiro> | null = null;

/** Esegue un giro, uno alla volta: se uno è già in corso si aspetta quello. */
export function eseguiGiro(): Promise<EsitoGiro> {
	inCorso ??= giroGiornaliero()
		.then(async (esito) => {
			ultimo = esito;
			console.log(descriviGiro(esito));
			if (esito.errori.length > 0) {
				await avvisa('pianificatore', descriviGiro(esito).replace('[pianificatore] ', ''));
			}
			await controllaSegreto();
			return esito;
		})
		.finally(() => {
			inCorso = null;
		});
	return inCorso;
}

/** L'esito dell'ultimo giro, per la pagina di stato. */
export function ultimoGiro(): EsitoGiro | null {
	return ultimo;
}

let avviato = false;

/** Avvia il pianificatore una sola volta per processo: un giro subito, poi ogni giorno. */
export function avviaPianificatore(): void {
	if (avviato) return;
	avviato = true;
	void eseguiGiro();
	const programma = () => {
		const timer = setTimeout(() => {
			void eseguiGiro().finally(programma);
		}, attesaFinoAlGiro());
		// Il timer non deve tenere in vita il processo (test, arresto del container)
		timer.unref();
	};
	programma();
}
