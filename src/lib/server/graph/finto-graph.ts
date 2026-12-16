/**
 * Finto servizio Microsoft Graph + Entra ID per sviluppo e test (CLAUDE.md: dal cloud di
 * Claude Graph non è raggiungibile). Imita, in memoria, la parte di API che l'app usa:
 *
 * - token dell'app (client credentials) e, dalla F1.3, accesso degli organizzatori (OpenID
 *   Connect con codice di autorizzazione, id_token firmato, chiavi pubbliche);
 * - sito SharePoint, elenchi con colonne, righe con filtro `fields/X eq …`, ordinamento,
 *   creazione, aggiornamento, cancellazione; le colonne di ricerca ("lookup") copiano il
 *   titolo della riga collegata come fa Graph;
 * - dalla F2.3, la casella di posta: bozza, invio, ricerca in "Posta inviata" per categoria e
 *   cancellazione definitiva. I messaggi inviati si leggono da `/_prova/stato`.
 *
 * Solo sintassi TypeScript "cancellabile": lo esegue Node direttamente (scripts/e2e-server.mjs)
 * oltre a Vitest. Nessun import di SvelteKit.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { COLONNE_ATTESE, ELENCHI } from '../elenchi/colonne.ts';
import { creaFintoEntra } from './finto-entra.ts';

export interface RigaFinta {
	id: string;
	fields: Record<string, unknown>;
}

export interface ElencoFinto {
	id: string;
	nome: string;
	colonne: string[];
	righe: RigaFinta[];
	prossimoId: number;
	/** Colonna di ricerca → elenco collegato. */
	ricerche: Record<string, string>;
	/** Colonne a scelta → valori ammessi (assente = colonna di testo, nessun controllo). */
	scelte: Record<string, string[]>;
}

export interface MessaggioFinto {
	id: string;
	casella: string;
	oggetto: string;
	html: string;
	a: string[];
	categorie: string[];
	cartella: 'bozze' | 'inviata';
}

export interface StatoFinto {
	idSito: string;
	elenchi: Record<string, ElencoFinto>;
	/** Messaggi della casella mittente (bozze e posta inviata). */
	posta: MessaggioFinto[];
	prossimoMessaggio: number;
	/** Invii da far fallire (stato HTTP), per provare gli errori di posta. */
	erroriInvio: number[];
	/** Richieste ricevute, per i test: metodo e percorso. */
	richieste: { metodo: string; percorso: string }[];
	/** Risposte forzate per le prossime chiamate (stato HTTP), per provare i nuovi tentativi. */
	errori: number[];
	/** Righe cancellate, come le conserva il cestino del sito SharePoint (contenuto compreso). */
	cestino: { elenco: string; fields: Record<string, unknown> }[];
}

const RICERCHE: Record<string, Record<string, string>> = {
	[ELENCHI.iscrizioni]: { Evento: ELENCHI.eventi, Tavolo: ELENCHI.tavoli },
	[ELENCHI.tavoli]: { Evento: ELENCHI.eventi }
};

/** Stato iniziale: i tre elenchi vuoti con tutte le colonne attese. */
export function statoIniziale(): StatoFinto {
	const elenchi: Record<string, ElencoFinto> = {};
	let numero = 1;
	for (const [nome, colonne] of Object.entries(COLONNE_ATTESE)) {
		elenchi[nome] = {
			id: `elenco-${numero++}`,
			nome,
			colonne: [...colonne, 'ID', 'Created', 'Modified'],
			righe: [],
			prossimoId: 1,
			ricerche: RICERCHE[nome] ?? {},
			scelte: {}
		};
	}
	return {
		idSito: 'finto.sharepoint.com,sito-1,web-1',
		elenchi,
		posta: [],
		prossimoMessaggio: 1,
		erroriInvio: [],
		richieste: [],
		errori: [],
		cestino: []
	};
}

function leggiCorpo(richiesta: IncomingMessage): Promise<string> {
	return new Promise((resolve, reject) => {
		let testo = '';
		richiesta.setEncoding('utf8');
		richiesta.on('data', (pezzo: string) => (testo += pezzo));
		richiesta.on('end', () => resolve(testo));
		richiesta.on('error', reject);
	});
}

function rispondi(
	risposta: ServerResponse,
	stato: number,
	corpo?: unknown,
	tipo = 'application/json'
) {
	if (corpo === undefined) {
		risposta.writeHead(stato);
		risposta.end();
		return;
	}
	const testo = tipo === 'application/json' ? JSON.stringify(corpo) : (corpo as string);
	risposta.writeHead(stato, { 'content-type': tipo });
	risposta.end(testo);
}

function errore(risposta: ServerResponse, stato: number, codice: string, messaggio = codice) {
	rispondi(risposta, stato, { error: { code: codice, message: messaggio } });
}

/** Valore di un filtro OData: 'testo' (apici raddoppiati), numero, null, true/false. */
function valoreFiltro(testo: string): unknown {
	const t = testo.trim();
	if (t === 'null') return null;
	if (t === 'true') return true;
	if (t === 'false') return false;
	if (t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
	const numero = Number(t);
	if (!Number.isNaN(numero)) return numero;
	return t;
}

/** Filtro OData sui campi: condizioni `fields/X op valore` unite da `and`. */
export function applicaFiltro(righe: RigaFinta[], filtro: string | null): RigaFinta[] {
	if (!filtro) return righe;
	const condizioni = filtro.split(/\s+and\s+/i).map((parte) => {
		const m = /^fields\/(\w+)\s+(eq|ne|lt|le|gt|ge)\s+(.+)$/i.exec(parte.trim());
		if (!m) throw new Error(`Filtro non supportato dal finto Graph: ${parte}`);
		return { colonna: m[1], operatore: m[2].toLowerCase(), valore: valoreFiltro(m[3]) };
	});
	return righe.filter((riga) =>
		condizioni.every(({ colonna, operatore, valore }) => {
			let attuale = riga.fields[colonna] ?? null;
			// Graph conserva gli id delle ricerche come testo ma li filtra anche come numeri
			if (colonna.endsWith('LookupId') && typeof valore === 'number' && attuale !== null) {
				attuale = Number(attuale);
			}
			switch (operatore) {
				case 'eq':
					return attuale === valore;
				case 'ne':
					return attuale !== valore;
				case 'lt':
					return attuale !== null && (attuale as string | number) < (valore as string | number);
				case 'le':
					return attuale !== null && (attuale as string | number) <= (valore as string | number);
				case 'gt':
					return attuale !== null && (attuale as string | number) > (valore as string | number);
				case 'ge':
					return attuale !== null && (attuale as string | number) >= (valore as string | number);
				default:
					return false;
			}
		})
	);
}

function ordinaRighe(righe: RigaFinta[], ordina: string | null): RigaFinta[] {
	if (!ordina) return righe;
	const m = /^fields\/(\w+)(?:\s+(asc|desc))?$/i.exec(ordina.trim());
	if (!m) throw new Error(`Ordinamento non supportato dal finto Graph: ${ordina}`);
	const colonna = m[1];
	const verso = (m[2] ?? 'asc').toLowerCase() === 'desc' ? -1 : 1;
	return [...righe].sort((a, b) => {
		const va = a.fields[colonna] ?? null;
		const vb = b.fields[colonna] ?? null;
		if (va === vb) return 0;
		if (va === null) return 1;
		if (vb === null) return -1;
		return (va as string | number) < (vb as string | number) ? -verso : verso;
	});
}

/** Applica i campi a una riga, risolvendo le colonne di ricerca come fa Graph. */
function scriviCampi(
	stato: StatoFinto,
	elenco: ElencoFinto,
	riga: RigaFinta,
	campi: Record<string, unknown>
) {
	for (const [nome, valore] of Object.entries(campi)) {
		const ricerca = nome.endsWith('LookupId') ? nome.slice(0, -'LookupId'.length) : null;
		if (ricerca && elenco.ricerche[ricerca]) {
			const collegato = stato.elenchi[elenco.ricerche[ricerca]];
			// Graph accetta l'id della riga collegata come numero o testo
			const idCollegato =
				typeof valore === 'number' ? String(valore) : typeof valore === 'string' ? valore : null;
			const destinazione = collegato.righe.find((r) => r.id === idCollegato);
			if (idCollegato !== null && !destinazione) {
				throw new Error(`Riga ${idCollegato} non trovata in ${collegato.nome}`);
			}
			riga.fields[nome] = idCollegato;
			riga.fields[ricerca] = destinazione ? (destinazione.fields.Title ?? null) : null;
			continue;
		}
		if (!elenco.colonne.includes(nome)) {
			throw new Error(`Colonna ${nome} inesistente in ${elenco.nome}`);
		}
		riga.fields[nome] = valore;
	}
	riga.fields.Modified = new Date().toISOString();
}

function elementoGraph(riga: RigaFinta) {
	return { id: riga.id, fields: { ...riga.fields, id: riga.id } };
}

/** Gestisce una richiesta; restituisce false se il percorso non è suo. */
async function gestisci(
	stato: StatoFinto,
	richiesta: IncomingMessage,
	risposta: ServerResponse
): Promise<boolean> {
	const url = new URL(richiesta.url ?? '/', 'http://finto');
	const metodo = richiesta.method ?? 'GET';

	// Errori forzati dai test (uno per chiamata, in ordine)
	if (stato.errori.length > 0 && url.pathname.startsWith('/v1.0/')) {
		const forzato = stato.errori.shift() as number;
		risposta.setHeader('retry-after', '0');
		errore(risposta, forzato, 'forzato', 'Errore forzato dal test');
		return true;
	}

	// Percorsi di servizio per i test: stato e azzeramento
	if (url.pathname === '/_prova/stato' && metodo === 'GET') {
		rispondi(risposta, 200, {
			elenchi: Object.fromEntries(
				Object.values(stato.elenchi).map((e) => [e.nome, e.righe.map(elementoGraph)])
			),
			posta: stato.posta
		});
		return true;
	}
	if (url.pathname === '/_prova/azzera' && metodo === 'POST') {
		const nuovo = statoIniziale();
		stato.elenchi = nuovo.elenchi;
		stato.posta = [];
		stato.erroriInvio = [];
		stato.richieste = [];
		stato.errori = [];
		rispondi(risposta, 204);
		return true;
	}

	if (!url.pathname.startsWith('/v1.0/')) return false;
	if (richiesta.headers.authorization !== 'Bearer token-finto') {
		return (errore(risposta, 401, 'InvalidAuthenticationToken'), true);
	}

	if (url.pathname.startsWith('/v1.0/users/'))
		return gestisciPosta(stato, richiesta, risposta, url);

	// Sito per nome: /v1.0/sites/{host}:/sites/{nome}
	const sitoPerNome = /^\/v1\.0\/sites\/[^/]+:\/sites\/[^/]+$/.exec(url.pathname);
	if (sitoPerNome && metodo === 'GET') {
		rispondi(risposta, 200, { id: stato.idSito, displayName: 'Tana del Beholder (finta)' });
		return true;
	}

	// Elenchi del sito: /v1.0/sites/{id}/lists/{nome o id}/…
	const m =
		/^\/v1\.0\/sites\/([^/]+)\/lists\/([^/]+)(?:\/(columns|items)(?:\/([^/]+)(?:\/(fields))?)?)?$/.exec(
			url.pathname
		);
	if (!m) return false;
	if (decodeURIComponent(m[1]) !== stato.idSito)
		return (errore(risposta, 404, 'itemNotFound'), true);
	const nomeElenco = decodeURIComponent(m[2]);
	const elenco = Object.values(stato.elenchi).find(
		(e) => e.nome === nomeElenco || e.id === nomeElenco
	);
	if (!elenco) return (errore(risposta, 404, 'itemNotFound', 'Elenco non trovato'), true);
	const risorsa = m[3];
	const idRiga = m[4] ? decodeURIComponent(m[4]) : null;
	const soloCampi = Boolean(m[5]);

	if (!risorsa && metodo === 'GET') {
		rispondi(risposta, 200, { id: elenco.id, displayName: elenco.nome });
		return true;
	}

	if (risorsa === 'columns' && metodo === 'GET') {
		rispondi(risposta, 200, {
			value: elenco.colonne.map((name) => ({
				name,
				displayName: name,
				...(elenco.scelte[name] ? { choice: { choices: elenco.scelte[name] } } : {})
			}))
		});
		return true;
	}

	if (risorsa !== 'items') return false;

	try {
		if (!idRiga && metodo === 'GET') {
			let righe = applicaFiltro(elenco.righe, url.searchParams.get('$filter'));
			righe = ordinaRighe(righe, url.searchParams.get('$orderby'));
			const massimo = Number(url.searchParams.get('$top'));
			if (massimo > 0) righe = righe.slice(0, massimo);
			rispondi(risposta, 200, { value: righe.map(elementoGraph) });
			return true;
		}
		if (!idRiga && metodo === 'POST') {
			const corpo = JSON.parse(await leggiCorpo(richiesta)) as { fields?: Record<string, unknown> };
			const riga: RigaFinta = { id: String(elenco.prossimoId++), fields: {} };
			riga.fields.Created = new Date().toISOString();
			scriviCampi(stato, elenco, riga, corpo.fields ?? {});
			riga.fields.ID = Number(riga.id);
			elenco.righe.push(riga);
			rispondi(risposta, 201, elementoGraph(riga));
			return true;
		}
		const riga = idRiga ? elenco.righe.find((r) => r.id === idRiga) : undefined;
		if (!riga) return (errore(risposta, 404, 'itemNotFound', 'Riga non trovata'), true);
		if (metodo === 'GET') {
			rispondi(risposta, 200, elementoGraph(riga));
			return true;
		}
		if (metodo === 'PATCH' && soloCampi) {
			const campi = JSON.parse(await leggiCorpo(richiesta)) as Record<string, unknown>;
			scriviCampi(stato, elenco, riga, campi);
			rispondi(risposta, 200, { ...riga.fields, id: riga.id });
			return true;
		}
		if (metodo === 'DELETE') {
			// Come SharePoint: la riga cancellata via Graph finisce nel cestino con tutti i campi
			stato.cestino.push({ elenco: elenco.nome, fields: structuredClone(riga.fields) });
			elenco.righe = elenco.righe.filter((r) => r !== riga);
			rispondi(risposta, 204);
			return true;
		}
	} catch (e) {
		errore(risposta, 400, 'invalidRequest', e instanceof Error ? e.message : String(e));
		return true;
	}
	return false;
}

interface MessaggioGraph {
	subject?: string;
	body?: { contentType?: string; content?: string };
	toRecipients?: { emailAddress?: { address?: string } }[];
	categories?: string[];
}

/** Casella di posta: /v1.0/users/{casella}/messages… e /mailFolders/sentitems/messages. */
async function gestisciPosta(
	stato: StatoFinto,
	richiesta: IncomingMessage,
	risposta: ServerResponse,
	url: URL
): Promise<boolean> {
	const metodo = richiesta.method ?? 'GET';
	const m =
		/^\/v1\.0\/users\/([^/]+)\/(?:messages(?:\/([^/]+)(?:\/(send|permanentDelete))?)?|mailFolders\/sentitems\/messages)$/.exec(
			url.pathname
		);
	if (!m) return false;
	const casella = decodeURIComponent(m[1]);
	const idMessaggio = m[2] ? decodeURIComponent(m[2]) : null;
	const azione = m[3] ?? null;
	const daCasella = stato.posta.filter((p) => p.casella === casella);

	// Elenco della posta inviata, con il filtro per categoria usato dalla pulizia a 30 giorni
	if (url.pathname.endsWith('/mailFolders/sentitems/messages') && metodo === 'GET') {
		let inviati = daCasella.filter((p) => p.cartella === 'inviata');
		const filtro = url.searchParams.get('$filter');
		if (filtro) {
			const f = /^categories\/any\(\w+:\w+ eq '((?:[^']|'')*)'\)$/.exec(filtro.trim());
			if (!f)
				return (errore(risposta, 400, 'invalidRequest', `Filtro non supportato: ${filtro}`), true);
			const categoria = f[1].replace(/''/g, "'");
			inviati = inviati.filter((p) => p.categorie.includes(categoria));
		}
		const conCorpo = (url.searchParams.get('$select') ?? '').split(',').includes('body');
		rispondi(risposta, 200, {
			value: inviati.map((p) => ({
				id: p.id,
				subject: p.oggetto,
				...(conCorpo ? { body: { contentType: 'html', content: p.html } } : {})
			}))
		});
		return true;
	}

	if (!idMessaggio && metodo === 'POST') {
		const corpo = JSON.parse(await leggiCorpo(richiesta)) as MessaggioGraph;
		const messaggio: MessaggioFinto = {
			id: `messaggio-${stato.prossimoMessaggio++}`,
			casella,
			oggetto: corpo.subject ?? '',
			html: corpo.body?.content ?? '',
			a: (corpo.toRecipients ?? []).map((r) => r.emailAddress?.address ?? ''),
			categorie: corpo.categories ?? [],
			cartella: 'bozze'
		};
		stato.posta.push(messaggio);
		rispondi(risposta, 201, { id: messaggio.id, subject: messaggio.oggetto });
		return true;
	}

	const messaggio = daCasella.find((p) => p.id === idMessaggio);
	if (!messaggio) return (errore(risposta, 404, 'ErrorItemNotFound'), true);

	if (azione === 'send' && metodo === 'POST') {
		if (stato.erroriInvio.length > 0) {
			return (errore(risposta, stato.erroriInvio.shift() as number, 'ErrorSendFallito'), true);
		}
		if (messaggio.cartella !== 'bozze') return (errore(risposta, 404, 'ErrorItemNotFound'), true);
		messaggio.cartella = 'inviata';
		rispondi(risposta, 202);
		return true;
	}
	if ((azione === 'permanentDelete' && metodo === 'POST') || (!azione && metodo === 'DELETE')) {
		stato.posta = stato.posta.filter((p) => p !== messaggio);
		rispondi(risposta, 204);
		return true;
	}
	return false;
}

export interface FintoGraph {
	/** Origine del servizio, es. "http://127.0.0.1:4800". */
	origine: string;
	stato: StatoFinto;
	/** Gestori aggiuntivi (l'accesso degli organizzatori, F1.3): provati prima di quelli di base. */
	gestori: ((richiesta: IncomingMessage, risposta: ServerResponse) => Promise<boolean>)[];
	chiudi: () => Promise<void>;
}

/** Avvia il finto servizio sulla porta indicata (0 = una porta libera), con l'accesso finto. */
export async function avviaFintoGraph(
	porta = 0,
	stato: StatoFinto = statoIniziale()
): Promise<FintoGraph> {
	const gestori: FintoGraph['gestori'] = [];
	const servizio = await avviaServer(porta, stato, gestori);
	gestori.push(await creaFintoEntra(servizio.origine));
	return servizio;
}

function avviaServer(
	porta: number,
	stato: StatoFinto,
	gestori: FintoGraph['gestori']
): Promise<FintoGraph> {
	const server: Server = createServer((richiesta, risposta) => {
		void (async () => {
			stato.richieste.push({
				metodo: richiesta.method ?? 'GET',
				percorso: new URL(richiesta.url ?? '/', 'http://finto').pathname
			});
			try {
				for (const gestore of gestori) {
					if (await gestore(richiesta, risposta)) return;
				}
				if (await gestisci(stato, richiesta, risposta)) return;
				errore(
					risposta,
					404,
					'nonGestito',
					`Percorso non gestito dal finto Graph: ${richiesta.method} ${richiesta.url}`
				);
			} catch (e) {
				errore(risposta, 500, 'errore', e instanceof Error ? e.message : String(e));
			}
		})();
	});
	return new Promise((resolve) => {
		server.listen(porta, '127.0.0.1', () => {
			const indirizzo = server.address();
			const portaReale = typeof indirizzo === 'object' && indirizzo ? indirizzo.port : porta;
			resolve({
				origine: `http://127.0.0.1:${portaReale}`,
				stato,
				gestori,
				chiudi: () => new Promise((fine) => server.close(() => fine()))
			});
		});
	});
}
