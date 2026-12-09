/**
 * Lettura e controllo dei valori del modulo, e traduzione nelle colonne di SharePoint, a
 * partire dalla definizione dei campi (`campi.ts`). Nessuna regola sui singoli campi vive nelle
 * pagine: chi aggiunge un campo in `campi.ts` lo trova già controllato e salvato.
 */
import type { CampoInUso } from './campi';

/** Valori del modulo: testo per testi e scelte, vero/falso per le caselle. */
export type Valori = Record<string, string | boolean>;

/** Messaggi di errore per campo. */
export type Errori = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TELEFONO = /^\+?[0-9 ().-]+$/;

/** Legge dal modulo i valori dei campi indicati (testi ripuliti dagli spazi ai lati). */
export function leggiValori(form: FormData, campi: readonly CampoInUso[]): Valori {
	const valori: Valori = {};
	for (const campo of campi) {
		const grezzo = form.get(campo.id);
		if (campo.tipo === 'casella') {
			valori[campo.id] = grezzo === 'on';
		} else {
			valori[campo.id] = typeof grezzo === 'string' ? grezzo.trim().replace(/\s+/g, ' ') : '';
		}
	}
	return valori;
}

/** Controlla i valori; restituisce un messaggio per ogni campo con un problema. */
export function validaValori(valori: Valori, campi: readonly CampoInUso[]): Errori {
	const errori: Errori = {};
	for (const campo of campi) {
		const valore = valori[campo.id];
		if (campo.tipo === 'casella') {
			if (campo.obbligatorio && valore !== true)
				errori[campo.id] = 'Per continuare serve la spunta.';
			continue;
		}
		const testo = typeof valore === 'string' ? valore : '';
		if (!testo) {
			if (campo.obbligatorio) {
				errori[campo.id] =
					campo.tipo === 'scelta' ? 'Scegli una risposta.' : 'Compila questo campo.';
			}
			continue;
		}
		if (campo.maxLunghezza && testo.length > campo.maxLunghezza) {
			errori[campo.id] = `Testo troppo lungo: al massimo ${campo.maxLunghezza} caratteri.`;
			continue;
		}
		switch (campo.tipo) {
			case 'scelta':
				if (!campo.opzioni?.includes(testo))
					errori[campo.id] = 'Scegli una delle risposte proposte.';
				break;
			case 'email':
				if (!EMAIL.test(testo)) errori[campo.id] = "L'indirizzo email non sembra scritto bene.";
				break;
			case 'telefono': {
				const cifre = testo.replace(/\D/g, '').length;
				if (!TELEFONO.test(testo) || cifre < 8 || cifre > 15) {
					errori[campo.id] =
						'Il numero non sembra giusto: scrivi solo cifre, spazi ed eventualmente il +.';
				}
				break;
			}
			case 'testo':
				break;
		}
	}
	return errori;
}

/** Valori dei campi con una colonna, pronti per l'elenco "Iscrizioni". */
export function aColonne(
	valori: Valori,
	campi: readonly CampoInUso[]
): Record<string, string | boolean | null> {
	const colonne: Record<string, string | boolean | null> = {};
	for (const campo of campi) {
		if (!campo.colonna) continue;
		const valore = valori[campo.id];
		if (campo.tipo === 'casella') colonne[campo.colonna] = valore === true;
		else if (campo.tipo === 'email')
			colonne[campo.colonna] = typeof valore === 'string' && valore ? valore.toLowerCase() : null;
		else colonne[campo.colonna] = typeof valore === 'string' && valore ? valore : null;
	}
	return colonne;
}
