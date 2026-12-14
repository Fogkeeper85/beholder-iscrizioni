import { describe, expect, it } from 'vitest';
import {
	conPreposizione,
	conPunto,
	fasciaEta,
	etaAllaData,
	formatData,
	formatGiorno,
	formatIntervallo,
	formatOra
} from './format';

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

describe('preposizione davanti agli anni', () => {
	it('segue il suono del numero', () => {
		expect(conPreposizione('da', 8)).toBe('dagli 8');
		expect(conPreposizione('da', 11)).toBe('dagli 11');
		expect(conPreposizione('da', 10)).toBe('dai 10');
		expect(conPreposizione('da', 14)).toBe('dai 14');
		expect(conPreposizione('a', 18)).toBe('ai 18');
		expect(conPreposizione('a', 11)).toBe('agli 11');
		expect(conPreposizione('a', 83)).toBe('agli 83');
	});
});

describe("fascia d'età e punto in mezzo", () => {
	it('scrive la fascia con le preposizioni giuste', () => {
		expect(fasciaEta(8, null)).toBe('dagli 8 anni');
		expect(fasciaEta(10, 14)).toBe('dai 10 ai 14 anni');
		expect(fasciaEta(8, 11)).toBe('dagli 8 agli 11 anni');
	});
	it('mette il punto con gli spazi solo tra le parti presenti', () => {
		expect(conPunto('sabato', 'Sede')).toBe('sabato · Sede');
		expect(conPunto('sabato', null)).toBe('sabato');
		expect(conPunto('sabato', '')).toBe('sabato');
	});
});
