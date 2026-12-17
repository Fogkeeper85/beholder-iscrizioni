import { describe, expect, it } from 'vitest';
import { avvisoOggi, quandoScade, statoSegreto, testoAvviso } from './segreto';

/** Mezzogiorno a Roma del giorno indicato (inverno: UTC+1). */
const giorno = (iso: string) => new Date(`${iso}T11:00:00Z`);

describe('scadenza del segreto client (F5.2)', () => {
	it('riconosce data mancante e data scritta male', () => {
		expect(statoSegreto('', giorno('2026-12-17')).livello).toBe('non impostata');
		expect(statoSegreto('08/12/2028', giorno('2026-12-17')).livello).toBe('non valida');
		expect(statoSegreto('2028-02-30', giorno('2026-12-17')).livello).toBe('non valida');
	});

	it('conta i giorni e sceglie il livello', () => {
		expect(statoSegreto('2028-12-08', giorno('2026-12-17'))).toEqual({
			livello: 'lontana',
			data: '08/12/2028',
			giorni: 722
		});
		expect(statoSegreto('2028-12-08', giorno('2028-10-09')).livello).toBe('vicina');
		expect(statoSegreto('2028-12-08', giorno('2028-10-09')).giorni).toBe(60);
		expect(statoSegreto('2028-12-08', giorno('2028-10-08')).livello).toBe('lontana');
		expect(statoSegreto('2028-12-08', giorno('2028-12-08'))).toMatchObject({
			livello: 'vicina',
			giorni: 0
		});
		expect(statoSegreto('2028-12-08', giorno('2028-12-09'))).toMatchObject({
			livello: 'scaduta',
			giorni: -1
		});
	});

	it('il giorno cambia a mezzanotte italiana, non UTC', () => {
		// 7 dicembre 2028, 23:30 a Roma = 22:30 UTC: manca ancora un giorno
		expect(statoSegreto('2028-12-08', new Date('2028-12-07T22:30:00Z')).giorni).toBe(1);
		// 8 dicembre 2028, 00:30 a Roma = 23:30 UTC del 7: scade oggi
		expect(statoSegreto('2028-12-08', new Date('2028-12-07T23:30:00Z')).giorni).toBe(0);
	});

	it("manda l'avviso il primo giorno, poi ogni settimana, poi ogni giorno", () => {
		const giorniConAvviso: number[] = [];
		for (let d = 70; d >= -2; d--) {
			const adesso = new Date(Date.UTC(2028, 11, 8, 11) - d * 24 * 60 * 60 * 1000);
			if (avvisoOggi(statoSegreto('2028-12-08', adesso))) giorniConAvviso.push(d);
		}
		expect(giorniConAvviso).toEqual([
			60, 56, 49, 42, 35, 28, 21, 14, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2
		]);
		expect(avvisoOggi(statoSegreto('', giorno('2028-12-01')))).toBe(false);
	});

	it("scrive quando scade e cosa fare, senza segreti nell'avviso", () => {
		expect(quandoScade(statoSegreto('2028-12-08', giorno('2028-12-07')))).toBe(
			'scade il 08/12/2028, tra 1 giorno'
		);
		expect(quandoScade(statoSegreto('2028-12-08', giorno('2028-12-08')))).toBe(
			'scade oggi (08/12/2028)'
		);
		expect(quandoScade(statoSegreto('2028-12-08', giorno('2028-12-10')))).toBe(
			'è scaduto il 08/12/2028'
		);
		const testo = testoAvviso(statoSegreto('2028-12-08', giorno('2028-11-10')));
		expect(testo).toContain('scade il 08/12/2028, tra 28 giorni');
		expect(testo).toContain('ENTRA_SEGRETO_SCADENZA');
		expect(testo).not.toContain('segreto-finto');
	});
});
