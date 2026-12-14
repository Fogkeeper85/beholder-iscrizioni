/**
 * Dal passo 1 del modulo (chi si iscrive e data di nascita) al percorso, con le regole d'età
 * dell'evento (§ 5 delle istruzioni): l'età si calcola alla data di inizio dell'evento, nel fuso
 * Europe/Rome. Se l'iscrizione non è possibile, un messaggio che spiega perché.
 */
import { conPreposizione, etaAllaData } from '#lib/format.ts';
import { CHI_FIGLIO, CHI_ME, type Percorso } from './campi';

/** Le regole d'età di un evento (sottoinsieme di Evento). */
export interface RegoleEta {
	dataInizio: Date;
	etaMinima: number;
	/** null = nessun limite. */
	etaMassima: number | null;
	adultiAmmessi: boolean;
}

export type EsitoPercorso =
	| { ok: true; percorso: Percorso; eta: number }
	| { ok: false; campo: 'chi' | 'dataNascita'; messaggio: string };

const INDIRIZZO = 'info@amicidelbeholder.it';

/** Data "AAAA-MM-GG" esistente, oppure null. */
export function dataValida(testo: string): string | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(testo.trim());
	if (!m) return null;
	try {
		return Temporal.PlainDate.from(testo.trim(), { overflow: 'reject' }).toString();
	} catch {
		return null;
	}
}

export function scegliPercorso(
	chi: string,
	dataNascita: string,
	evento: RegoleEta,
	adesso = new Date()
): EsitoPercorso {
	if (chi !== CHI_FIGLIO && chi !== CHI_ME) {
		return { ok: false, campo: 'chi', messaggio: 'Scegli chi stai iscrivendo.' };
	}
	const nascita = dataValida(dataNascita);
	if (!nascita) {
		return { ok: false, campo: 'dataNascita', messaggio: 'Indica una data di nascita valida.' };
	}
	const etaOggi = etaAllaData(nascita, adesso);
	if (etaOggi < 0 || etaOggi > 110) {
		return { ok: false, campo: 'dataNascita', messaggio: 'Controlla la data di nascita.' };
	}

	const eta = etaAllaData(nascita, evento.dataInizio);
	const io = chi === CHI_ME;

	// Prima i limiti d'età dell'evento, uguali per tutti
	if (eta < evento.etaMinima) {
		return {
			ok: false,
			campo: 'dataNascita',
			messaggio: `Questo evento è per partecipanti ${conPreposizione('da', evento.etaMinima)} anni in su: il giorno dell'evento ${io ? 'avrai' : 'avrà'} ${eta} anni.`
		};
	}
	if (evento.etaMassima !== null && eta > evento.etaMassima) {
		return {
			ok: false,
			campo: 'dataNascita',
			messaggio: `Questo evento è per partecipanti fino a ${evento.etaMassima} anni: il giorno dell'evento ${io ? 'avrai' : 'avrà'} ${eta} anni.`
		};
	}

	// Poi chi può compilare il modulo
	if (eta >= 18) {
		if (!evento.adultiAmmessi) {
			return {
				ok: false,
				campo: 'dataNascita',
				messaggio: `L'evento è per partecipanti fino a 17 anni compiuti. Se vuoi darci una mano come volontario scrivi a ${INDIRIZZO}.`
			};
		}
		if (!io) {
			return {
				ok: false,
				campo: 'chi',
				messaggio: `Chi ha già 18 anni si iscrive da solo: scegli «${CHI_ME}» se partecipi tu, oppure chiedigli di compilare il modulo da questo stesso link.`
			};
		}
		return { ok: true, percorso: 'D', eta };
	}
	if (!io) return { ok: true, percorso: 'A', eta };
	if (eta < 14) {
		return {
			ok: false,
			campo: 'chi',
			messaggio:
				'Sotto i 14 anni deve iscriverti un genitore. Chiedigli di compilare il modulo da questo stesso link.'
		};
	}
	return { ok: true, percorso: 'B', eta };
}
