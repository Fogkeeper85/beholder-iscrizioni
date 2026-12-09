import { describe, expect, it } from 'vitest';
import { etaAllaData, formatData, formatGiorno, formatIntervallo, formatOra } from './format';

describe('date nel fuso Europe/Rome', () => {
	// Le 23:30 UTC del 2 gennaio sono le 00:30 del 3 gennaio in Italia
	const mezzanotteItaliana = new Date('2027-01-02T23:30:00Z');

	it('formatta la data in ora italiana', () => {
		expect(formatData(mezzanotteItaliana)).toBe('03/01/2027');
		expect(formatOra(mezzanotteItaliana)).toBe('00:30');
	});

	it('scrive il giorno della settimana in italiano', () => {
		expect(formatGiorno(new Date('2027-01-03T13:30:00Z'))).toBe('domenica 03/01/2027');
	});

	it('formatta un intervallo nello stesso giorno con un solo giorno', () => {
		expect(
			formatIntervallo(new Date('2027-01-03T13:30:00Z'), new Date('2027-01-03T17:30:00Z'))
		).toBe('domenica 03/01/2027, 14:30–18:30');
	});

	it('rifiuta le date non valide', () => {
		expect(() => formatData(new Date('x'))).toThrow('Data non valida');
	});
});

describe('età alla data dell’evento', () => {
	const evento = new Date('2027-01-03T13:30:00Z');

	it('conta gli anni compiuti', () => {
		expect(etaAllaData('2013-01-03', evento)).toBe(14);
		expect(etaAllaData('2013-01-04', evento)).toBe(13);
		expect(etaAllaData('2019-01-02', evento)).toBe(8);
		expect(etaAllaData('1990-06-15', evento)).toBe(36);
	});

	it('usa il giorno italiano, non quello UTC', () => {
		// Alle 23:30 UTC del 2 gennaio in Italia è già il 3 gennaio: il compleanno è passato
		expect(etaAllaData('2013-01-03', new Date('2027-01-02T23:30:00Z'))).toBe(14);
	});

	it('rifiuta una data di nascita malformata', () => {
		expect(() => etaAllaData('2013/01/03', evento)).toThrow('Data di nascita non valida');
	});
});
