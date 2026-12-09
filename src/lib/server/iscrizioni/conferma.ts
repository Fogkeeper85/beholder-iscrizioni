/**
 * Conferma dal link e posti (§ 6.2, punti 2 e 3).
 *
 * - `confermaIscrizione`: chi ha il link conferma (A, D) o autorizza (B); in fila per evento
 *   si contano le confermate e si assegna "Confermata" o "Lista d'attesa"; poi l'email.
 * - `promuoviDallaListaDAttesa`: quando si libera un posto (iscrizione annullata, posti
 *   aumentati) le prime in lista, in ordine di conferma, diventano "Confermata" con l'email.
 *
 * Le email partono dopo aver scritto lo stato: se l'invio fallisce lo stato resta (il posto è
 * assegnato) e il problema finisce nel log con il solo codice.
 */
import type { Percorso } from '#lib/modulo/campi.ts';
import { avvisa } from '../avvisi';
import { categoriaEvento, inviaEmail } from '../email/invio';
import { emailEsito, type EsitoEmail } from '../email/testi';
import { ELENCHI, type StatoIscrizione } from '../elenchi/colonne';
import { aggiornaRiga, type Campi } from '../elenchi/elenchi';
import type { Evento } from '../eventi/eventi';
import { iscrizioniEvento, postiOccupati, type Iscrizione } from './iscrizioni';
import { inSequenza } from './sequenza';

function testo(valore: unknown): string {
	return typeof valore === 'string' ? valore.trim() : '';
}

/** Si può ancora confermare? Fino all'inizio dell'evento, se l'evento non è concluso. */
export function confermabile(evento: Evento, adesso = new Date()): boolean {
	return (evento.stato === 'Aperto' || evento.stato === 'Chiuso') && adesso < evento.dataInizio;
}

/** Destinatari delle email dopo la conferma, con il nome per il saluto. */
export function destinatari(iscrizione: Iscrizione): { a: string[]; nome: string } {
	const { campi } = iscrizione;
	if (iscrizione.percorso === 'D') {
		return { a: [testo(campi.EmailRagazzo)], nome: iscrizione.nomePartecipante };
	}
	const genitore = { a: [testo(campi.EmailGenitore)], nome: testo(campi.NomeGenitore) };
	// Percorso B: se il ragazzo ha lasciato la sua email, il riepilogo arriva anche a lui
	const ragazzo = testo(campi.EmailRagazzo);
	if (iscrizione.percorso === 'B' && ragazzo && ragazzo !== genitore.a[0]) {
		return {
			a: [...genitore.a, ragazzo],
			nome: `${genitore.nome} e ${iscrizione.nomePartecipante}`
		};
	}
	return genitore;
}

async function mandaEsito(
	evento: Evento,
	iscrizione: Iscrizione,
	esito: EsitoEmail
): Promise<boolean> {
	const { a, nome } = destinatari(iscrizione);
	const { oggetto, html } = emailEsito({
		esito,
		percorso: iscrizione.percorso as Percorso,
		evento,
		codice: iscrizione.codice,
		nomePartecipante: iscrizione.nomePartecipante,
		cognomePartecipante: iscrizione.cognomePartecipante,
		nomeDestinatario: nome
	});
	try {
		await inviaEmail({ a, oggetto, html, categoria: categoriaEvento(evento.slug) });
		return true;
	} catch (errore) {
		await avvisa(
			'email',
			`Email "${esito}" per ${iscrizione.codice} non inviata (${errore instanceof Error ? errore.message : String(errore)}): lo stato è stato scritto, l'email va mandata a mano.`
		);
		return false;
	}
}

export interface EsitoConferma {
	stato: StatoIscrizione;
	/** Falso se l'email di riepilogo o di lista d'attesa non è partita. */
	emailInviata: boolean;
}

/**
 * Conferma un'iscrizione "In attesa di conferma". `colonne` sono i valori del modulo di
 * conferma già tradotti (percorso B: foto, fine evento, delegato, nome di chi conferma).
 * Restituisce null se nel frattempo l'iscrizione non era più in attesa.
 */
export async function confermaIscrizione(
	evento: Evento,
	codice: string,
	colonne: Campi,
	adesso = new Date()
): Promise<EsitoConferma | null> {
	const risultato = await inSequenza(`evento-${evento.id}`, async () => {
		// Si rilegge tutto dentro la fila: stato e posti sono quelli di questo istante
		const iscrizioni = await iscrizioniEvento(evento.id);
		const iscrizione = iscrizioni.find((i) => i.codice === codice);
		if (!iscrizione || iscrizione.stato !== 'In attesa di conferma' || !iscrizione.percorso) {
			return null;
		}
		const stato: StatoIscrizione =
			postiOccupati(iscrizioni) < evento.postiMax ? 'Confermata' : "Lista d'attesa";
		const confermante =
			iscrizione.percorso === 'D'
				? `${iscrizione.nomePartecipante} ${iscrizione.cognomePartecipante}`
				: iscrizione.percorso === 'A'
					? `${testo(iscrizione.campi.NomeGenitore)} ${testo(iscrizione.campi.CognomeGenitore)}`
					: testo(colonne.NomeConfermante);
		const campi: Campi = {
			...colonne,
			Stato: stato,
			DataConferma: adesso.toISOString(),
			NomeConfermante: confermante,
			OperatoreModifica: 'conferma dal link',
			// A: autorizzazione data dal genitore nel modulo; B: nella conferma; D: non serve
			...(iscrizione.percorso === 'D' ? {} : { Autorizzato: true })
		};
		await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, campi);
		console.log(`[conferma] ${iscrizione.codice} (riga ${iscrizione.id}): ${stato}.`);
		return {
			iscrizione: { ...iscrizione, stato, campi: { ...iscrizione.campi, ...campi } },
			stato
		};
	});
	if (!risultato) return null;
	const emailInviata = await mandaEsito(
		evento,
		risultato.iscrizione,
		risultato.stato === 'Confermata' ? 'confermata' : 'attesa'
	);
	return { stato: risultato.stato, emailInviata };
}

/**
 * Assegna i posti liberi alle iscrizioni in lista d'attesa, in ordine di conferma, e scrive a
 * ciascuna. Restituisce i codici promossi.
 */
export async function promuoviDallaListaDAttesa(evento: Evento): Promise<string[]> {
	const promosse = await inSequenza(`evento-${evento.id}`, async () => {
		const iscrizioni = await iscrizioniEvento(evento.id);
		const liberi = evento.postiMax - postiOccupati(iscrizioni);
		if (liberi <= 0) return [];
		const inAttesa = iscrizioni
			.filter((i) => i.stato === "Lista d'attesa")
			.sort(
				(a, b) => (a.dataConferma?.getTime() ?? Infinity) - (b.dataConferma?.getTime() ?? Infinity)
			)
			.slice(0, liberi);
		for (const iscrizione of inAttesa) {
			await aggiornaRiga(ELENCHI.iscrizioni, iscrizione.id, {
				Stato: 'Confermata',
				OperatoreModifica: 'automatico'
			});
			console.log(
				`[conferma] ${iscrizione.codice} (riga ${iscrizione.id}): dalla lista d'attesa a Confermata.`
			);
		}
		return inAttesa;
	});
	for (const iscrizione of promosse) await mandaEsito(evento, iscrizione, 'promossa');
	return promosse.map((i) => i.codice);
}
