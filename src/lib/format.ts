/**
 * Formattazione per l'interfaccia in italiano: date gg/mm/aaaa e orari nel fuso Europe/Rome,
 * indipendentemente dal fuso orario del server (le date sono salvate in UTC, § 4.2).
 */

export const FUSO_ORARIO = 'Europe/Rome';

const dataFormatter = new Intl.DateTimeFormat('it-IT', {
	timeZone: FUSO_ORARIO,
	day: '2-digit',
	month: '2-digit',
	year: 'numeric'
});

const giornoFormatter = new Intl.DateTimeFormat('it-IT', {
	timeZone: FUSO_ORARIO,
	weekday: 'long',
	day: '2-digit',
	month: '2-digit',
	year: 'numeric'
});

const oraFormatter = new Intl.DateTimeFormat('it-IT', {
	timeZone: FUSO_ORARIO,
	hour: '2-digit',
	minute: '2-digit'
});

function controlla(data: Date): void {
	if (Number.isNaN(data.getTime())) throw new TypeError('Data non valida');
}

/** "15/12/2026" nel fuso Europe/Rome. */
export function formatData(data: Date): string {
	controlla(data);
	return dataFormatter.format(data);
}

/** "martedì 15/12/2026" nel fuso Europe/Rome. */
export function formatGiorno(data: Date): string {
	controlla(data);
	return giornoFormatter.format(data).replace(',', '');
}

/** "17:00" nel fuso Europe/Rome. */
export function formatOra(data: Date): string {
	controlla(data);
	return oraFormatter.format(data);
}

/** "martedì 15/12/2026, 17:00". */
export function formatDataOra(data: Date): string {
	return `${formatGiorno(data)}, ${formatOra(data)}`;
}

/** "sabato 03/01/2027, 14:30–18:30" (stesso giorno) oppure le due date per intero. */
export function formatIntervallo(inizio: Date, fine: Date): string {
	return formatData(inizio) === formatData(fine)
		? `${formatGiorno(inizio)}, ${formatOra(inizio)}–${formatOra(fine)}`
		: `${formatDataOra(inizio)} – ${formatDataOra(fine)}`;
}

/**
 * Età compiuta alla data indicata (§ 5: l'età si calcola alla data di inizio dell'evento),
 * contando i giorni nel fuso Europe/Rome. `nascita` è una data "AAAA-MM-GG".
 */
export function etaAllaData(nascita: string, giorno: Date): number {
	const [anno, mese, giornoNascita] = nascita.split('-').map(Number);
	if (!anno || !mese || !giornoNascita) throw new TypeError('Data di nascita non valida');
	const parti = Object.fromEntries(
		new Intl.DateTimeFormat('en-CA', {
			timeZone: FUSO_ORARIO,
			year: 'numeric',
			month: 'numeric',
			day: 'numeric'
		})
			.formatToParts(giorno)
			.map((parte) => [parte.type, Number(parte.value)])
	);
	let eta = parti.year - anno;
	if (parti.month < mese || (parti.month === mese && parti.day < giornoNascita)) eta -= 1;
	return eta;
}
