/**
 * Limitazione dei tentativi per indirizzo IP sul modulo di iscrizione e sulla pagina di
 * conferma (§ 9), ripresa dal doposcuola (`limitazione-ip.ts`).
 *
 * Dietro Tailscale Funnel l'indirizzo arriva nell'intestazione X-Forwarded-For, impostata da
 * Tailscale Serve (ADDRESS_HEADER nel docker-compose.yml). I conteggi stanno in memoria: un
 * riavvio dell'app li azzera, ed è accettabile. Gli indirizzi non finiscono nei log.
 */
import type { RequestEvent } from '@sveltejs/kit';

const INDIRIZZI_MASSIMI = 10_000;

export class LimitatoreIp {
	readonly #eventi = new Map<string, number[]>();

	constructor(
		/** Numero di eventi ammessi nella finestra. */
		readonly massimo: number,
		/** Durata della finestra, in millisecondi. */
		readonly finestraMs: number
	) {}

	#recenti(ip: string, adesso: number): number[] {
		const recenti = (this.#eventi.get(ip) ?? []).filter((t) => adesso - t < this.finestraMs);
		if (recenti.length === 0) this.#eventi.delete(ip);
		else this.#eventi.set(ip, recenti);
		return recenti;
	}

	/** L'indirizzo ha esaurito i tentativi? Se sì, tra quanti minuti può riprovare. */
	bloccato(ip: string | null, adesso = Date.now()): number | null {
		if (!ip) return null;
		const recenti = this.#recenti(ip, adesso);
		if (recenti.length < this.massimo) return null;
		return Math.max(1, Math.ceil((recenti[0] + this.finestraMs - adesso) / 60_000));
	}

	/** Conta un evento (un'iscrizione inviata, un codice sbagliato) per questo indirizzo. */
	conta(ip: string | null, adesso = Date.now()): void {
		if (!ip) return;
		if (this.#eventi.size >= INDIRIZZI_MASSIMI) {
			for (const chiave of this.#eventi.keys()) this.#recenti(chiave, adesso);
			// Se resta pieno (moltissimi indirizzi diversi) si ricomincia da capo
			if (this.#eventi.size >= INDIRIZZI_MASSIMI) this.#eventi.clear();
		}
		this.#eventi.set(ip, [...this.#recenti(ip, adesso), adesso]);
	}

	/** Dimentica tutti i conteggi (nei test). */
	azzera(): void {
		this.#eventi.clear();
	}
}

/**
 * Iscrizioni inviate da uno stesso indirizzo: 10 all'ora bastano a una famiglia numerosa o a
 * una scuola, e fermano chi riempie il modulo in automatico.
 */
export const limiteIscrizioni = new LimitatoreIp(10, 60 * 60 * 1000);

/** Codici di conferma inesistenti provati da uno stesso indirizzo: 20 ogni quarto d'ora. */
export const limiteCodici = new LimitatoreIp(20, 15 * 60 * 1000);

/** Indirizzo di chi fa la richiesta; null se non si può sapere. */
export function indirizzoClient(event: Pick<RequestEvent, 'getClientAddress'>): string | null {
	try {
		return event.getClientAddress() || null;
	} catch {
		return null;
	}
}
