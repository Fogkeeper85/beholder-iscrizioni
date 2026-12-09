/**
 * Chiamate a Microsoft Graph con il token dell'app: JSON in entrata e in uscita, nuovi
 * tentativi sugli errori temporanei (429 e 5xx, rispettando Retry-After), un solo rinnovo del
 * token su 401. Gli errori riportano codice e stato, mai il contenuto delle righe.
 */
import { baseGraph } from './indirizzi';
import { azzeraToken, tokenGraph } from './token';

export class ErroreGraph extends Error {
	constructor(
		public readonly stato: number,
		public readonly codice: string,
		messaggio: string
	) {
		super(messaggio);
		this.name = 'ErroreGraph';
	}
}

export type Metodo = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface OpzioniRichiesta {
	corpo?: unknown;
	intestazioni?: Record<string, string>;
	/** Numero massimo di tentativi (predefinito 3). */
	tentativi?: number;
}

const ATTESA_BASE_MS = 500;

function attesa(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Legge il codice di errore dal corpo JSON di Graph, se c'è. */
async function codiceErrore(risposta: Response): Promise<string> {
	try {
		const dati = (await risposta.json()) as { error?: { code?: string } };
		return dati.error?.code ?? 'sconosciuto';
	} catch {
		return 'sconosciuto';
	}
}

/**
 * Esegue una chiamata a Graph. `percorso` è relativo alla base ("/sites/…") oppure un
 * indirizzo completo (per le pagine successive, "@odata.nextLink").
 * Restituisce il JSON della risposta, o null per le risposte senza contenuto.
 */
export async function graph<T = unknown>(
	metodo: Metodo,
	percorso: string,
	{ corpo, intestazioni = {}, tentativi = 3 }: OpzioniRichiesta = {}
): Promise<T> {
	const indirizzo = percorso.startsWith('http') ? percorso : `${baseGraph()}${percorso}`;
	let tokenRinnovato = false;

	for (let tentativo = 1; ; tentativo++) {
		const token = await tokenGraph();
		const risposta = await fetch(indirizzo, {
			method: metodo,
			headers: {
				authorization: `Bearer ${token}`,
				accept: 'application/json',
				...(corpo !== undefined ? { 'content-type': 'application/json' } : {}),
				...intestazioni
			},
			body: corpo !== undefined ? JSON.stringify(corpo) : undefined
		});

		if (risposta.ok) {
			if (risposta.status === 204) return null as T;
			const testo = await risposta.text();
			return (testo ? JSON.parse(testo) : null) as T;
		}

		// Token scaduto o revocato: si rinnova una volta sola
		if (risposta.status === 401 && !tokenRinnovato) {
			tokenRinnovato = true;
			azzeraToken();
			await risposta.body?.cancel();
			continue;
		}

		const temporaneo = risposta.status === 429 || risposta.status >= 500;
		if (temporaneo && tentativo < tentativi) {
			const dopo = Number(risposta.headers.get('retry-after'));
			await risposta.body?.cancel();
			await attesa(dopo > 0 ? dopo * 1000 : ATTESA_BASE_MS * 2 ** (tentativo - 1));
			continue;
		}

		const codice = await codiceErrore(risposta);
		throw new ErroreGraph(
			risposta.status,
			codice,
			`Graph ${metodo} ${percorso.replace(/\?.*$/, '')} → ${risposta.status} ${codice}`
		);
	}
}

/** Legge tutte le pagine di una raccolta ("value" + "@odata.nextLink"). */
export async function graphTutti<T>(percorso: string, opzioni?: OpzioniRichiesta): Promise<T[]> {
	const risultati: T[] = [];
	let prossimo: string | undefined = percorso;
	while (prossimo) {
		const pagina: { value: T[]; '@odata.nextLink'?: string } = await graph(
			'GET',
			prossimo,
			opzioni
		);
		risultati.push(...pagina.value);
		prossimo = pagina['@odata.nextLink'];
	}
	return risultati;
}
