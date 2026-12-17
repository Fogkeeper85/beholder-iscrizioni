/**
 * Avvisi interni a info@amicidelbeholder.it (§ 6.2, punto 5): link con codice inesistente o
 * già usato, email non partite, problemi degli elenchi e del pianificatore, segreto client in
 * scadenza (F5.2). Contengono solo codici, id e codici di errore, mai dati delle persone.
 *
 * Per non intasare la casella, ogni tipo di avviso parte al massimo una volta ogni 15 minuti:
 * il primo subito, quelli successivi raccolti in un'unica email alla fine della finestra.
 * Se l'avviso stesso non parte, resta solo la riga nel log.
 */
import { CASELLA_MITTENTE } from '$app/env/private';
import { inviaEmail } from './email/invio';
import { esc } from './email/testi';

export type TipoAvviso = 'codice' | 'email' | 'elenchi' | 'pianificatore' | 'segreto';

const TITOLI: Record<TipoAvviso, string> = {
	codice: 'link di conferma non validi',
	email: 'email non partite',
	elenchi: 'problemi con gli elenchi SharePoint',
	pianificatore: 'problemi del pianificatore',
	segreto: "segreto dell'app da rinnovare"
};

export const FINESTRA_AVVISI_MS = 15 * 60 * 1000;
const RIGHE_MASSIME = 50;

interface StatoTipo {
	/** Quando è partito l'ultimo avviso di questo tipo. */
	ultimo: number;
	/** Righe in attesa della fine della finestra. */
	inAttesa: string[];
	/** Righe in più oltre il massimo, solo contate. */
	inPiu: number;
	timer: ReturnType<typeof setTimeout> | null;
}

const stati = new Map<TipoAvviso, StatoTipo>();

async function manda(tipo: TipoAvviso, righe: string[], inPiu: number): Promise<void> {
	if (!CASELLA_MITTENTE) return;
	const elenco = righe.map((r) => `<li>${esc(r)}</li>`).join('');
	const altre = inPiu > 0 ? `<p>E altri ${inPiu} avvisi dello stesso tipo.</p>` : '';
	try {
		await inviaEmail({
			a: [CASELLA_MITTENTE],
			oggetto: `[App iscrizioni] Avviso: ${TITOLI[tipo]}`,
			html: `<!DOCTYPE html><html lang="it"><body style="font-family:Arial,Helvetica,sans-serif"><p>L'app delle iscrizioni segnala:</p><ul>${elenco}</ul>${altre}<p style="color:#5e4630">Per i dettagli: pagina Stato dell'app e log del container sul NAS.</p></body></html>`,
			categoria: 'Beholder: avvisi'
		});
	} catch (errore) {
		console.log(
			`[avvisi] Avviso "${tipo}" non inviato: ${errore instanceof Error ? errore.message : String(errore)}`
		);
	}
}

/** Segnala un problema; non lancia mai errori. */
export async function avvisa(tipo: TipoAvviso, riga: string, adesso = Date.now()): Promise<void> {
	console.log(`[avvisi] ${tipo}: ${riga}`);
	let stato = stati.get(tipo);
	if (!stato) {
		stato = { ultimo: 0, inAttesa: [], inPiu: 0, timer: null };
		stati.set(tipo, stato);
	}
	if (adesso - stato.ultimo >= FINESTRA_AVVISI_MS && !stato.timer) {
		stato.ultimo = adesso;
		await manda(tipo, [riga], 0);
		return;
	}
	if (stato.inAttesa.length < RIGHE_MASSIME) stato.inAttesa.push(riga);
	else stato.inPiu++;
	if (!stato.timer) {
		const attesa = Math.max(0, stato.ultimo + FINESTRA_AVVISI_MS - adesso);
		const s = stato;
		s.timer = setTimeout(() => {
			const righe = s.inAttesa;
			const inPiu = s.inPiu;
			s.inAttesa = [];
			s.inPiu = 0;
			s.timer = null;
			s.ultimo = Date.now();
			void manda(tipo, righe, inPiu);
		}, attesa);
		// Il timer non deve tenere in vita il processo
		s.timer.unref();
	}
}

/** Righe in attesa per tipo (nei test e nella pagina di stato). */
export function avvisiInAttesa(): Partial<Record<TipoAvviso, number>> {
	return Object.fromEntries([...stati].map(([tipo, s]) => [tipo, s.inAttesa.length + s.inPiu]));
}

/** Dimentica finestre e avvisi in attesa (nei test). */
export function azzeraAvvisi(): void {
	for (const s of stati.values()) if (s.timer) clearTimeout(s.timer);
	stati.clear();
}
