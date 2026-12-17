/**
 * Scadenza del segreto client dell'app registrata in Entra (F5.2). Quando il segreto scade
 * l'app non ottiene più token da Graph (niente elenchi, niente email) e gli organizzatori non
 * entrano più. La data sta in ENTRA_SEGRETO_SCADENZA nell'`app.env`, accanto al segreto, e si
 * cambia a ogni rinnovo.
 *
 * Da SOGLIE.avvisoSegretoGiorni prima della scadenza la pagina di stato la segnala e il
 * pianificatore manda un avviso a info@: il primo giorno, poi una volta alla settimana, poi
 * ogni giorno nell'ultima settimana. Dopo la scadenza l'avviso non può più partire (serve lo
 * stesso segreto): per questo comincia con largo anticipo.
 */
import { ENTRA_SEGRETO_SCADENZA } from '$app/env/private';
import { FUSO_ORARIO } from '#lib/format.ts';
import { avvisa } from './avvisi';
import { SOGLIE } from './configurazione';

export type LivelloSegreto = 'non impostata' | 'non valida' | 'lontana' | 'vicina' | 'scaduta';

export interface StatoSegreto {
	livello: LivelloSegreto;
	/** Data di scadenza come GG/MM/AAAA, se valida. */
	data: string | null;
	/** Giorni che mancano: 0 = scade oggi, negativo = già scaduto. */
	giorni: number | null;
}

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Dove sta il segreto rispetto alla sua scadenza, contando i giorni in ora italiana. */
export function statoSegreto(
	scadenza: string,
	adesso = new Date(),
	soglia: number = SOGLIE.avvisoSegretoGiorni
): StatoSegreto {
	if (!scadenza) return { livello: 'non impostata', data: null, giorni: null };
	let giorno: Temporal.PlainDate;
	try {
		if (!DATA_ISO.test(scadenza)) throw new RangeError('formato');
		giorno = Temporal.PlainDate.from(scadenza, { overflow: 'reject' });
	} catch {
		return { livello: 'non valida', data: null, giorni: null };
	}
	const oggi = Temporal.Instant.fromEpochMilliseconds(adesso.getTime())
		.toZonedDateTimeISO(FUSO_ORARIO)
		.toPlainDate();
	const giorni = oggi.until(giorno, { largestUnit: 'days' }).days;
	const data = `${String(giorno.day).padStart(2, '0')}/${String(giorno.month).padStart(2, '0')}/${giorno.year}`;
	const livello: LivelloSegreto = giorni < 0 ? 'scaduta' : giorni <= soglia ? 'vicina' : 'lontana';
	return { livello, data, giorni };
}

/** Vero nei giorni in cui parte l'avviso a info@. */
export function avvisoOggi(stato: StatoSegreto, soglia: number = SOGLIE.avvisoSegretoGiorni) {
	if (stato.giorni === null || stato.livello === 'lontana') return false;
	return stato.giorni === soglia || stato.giorni % 7 === 0 || stato.giorni <= 7;
}

/** Quando scade, in parole: "scade il 08/12/2028, tra 3 giorni". */
export function quandoScade(stato: StatoSegreto): string {
	if (stato.giorni === null || !stato.data) return '';
	if (stato.giorni < 0) return `è scaduto il ${stato.data}`;
	if (stato.giorni === 0) return `scade oggi (${stato.data})`;
	return `scade il ${stato.data}, tra ${stato.giorni} ${stato.giorni === 1 ? 'giorno' : 'giorni'}`;
}

/** Testo dell'avviso a info@: niente segreti, solo la data e cosa fare. */
export function testoAvviso(stato: StatoSegreto): string {
	return (
		`Il segreto client dell'app "Iscrizioni Beholder" in Entra ${quandoScade(stato)}. ` +
		"Senza un segreto valido l'app non legge gli elenchi, non manda email e gli organizzatori " +
		'non entrano. Per rinnovarlo: nuovo segreto in Entra (Registrazioni app → Iscrizioni ' +
		'Beholder → Certificati e segreti), poi ENTRA_CLIENT_SECRET ed ENTRA_SEGRETO_SCADENZA ' +
		"nell'app.env sul NAS, poi Arresta → Crea del progetto beholder."
	);
}

/** Stato del segreto configurato sul NAS. */
export function statoSegretoConfigurato(adesso = new Date()): StatoSegreto {
	return statoSegreto(ENTRA_SEGRETO_SCADENZA, adesso);
}

/** Controllo del pianificatore: manda l'avviso nei giorni previsti. Non lancia errori. */
export async function controllaSegreto(adesso = new Date()): Promise<StatoSegreto> {
	const stato = statoSegretoConfigurato(adesso);
	if (avvisoOggi(stato)) await avvisa('segreto', testoAvviso(stato), adesso.getTime());
	return stato;
}
