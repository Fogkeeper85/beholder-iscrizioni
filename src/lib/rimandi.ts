/**
 * "Indietro" (o un link vecchio) non deve mai portare a una pagina di errore: quando quello che
 * una pagina mostra non c'è più (evento cancellato, archiviato o con un indirizzo nuovo,
 * iscrizione cancellata, pagina inesistente) l'app manda alla pagina più vicina che esiste, con
 * `?avviso=…` nell'indirizzo, e quella pagina spiega cosa è successo (richiesta di Manuel,
 * 21/12/2026). Qui i testi degli avvisi, letti sia dal server sia dal browser; i rimandi stanno
 * in `#lib/server/rimandi.ts`.
 */

/** Avvisi della pagina iniziale, per le famiglie. */
export const AVVISI_PUBBLICI = {
	evento:
		"L'evento che cercavi non è disponibile: forse si è già concluso, non è ancora aperto o ha un indirizzo nuovo.",
	pagina: "La pagina che cercavi non c'è: forse il link è vecchio o incompleto."
} as const;

/** Avvisi dell'area degli organizzatori. */
export const AVVISI_ORGANIZZATORI = {
	evento: "L'evento che cercavi non c'è più: forse è stato cancellato in SharePoint.",
	iscrizione: "L'iscrizione che cercavi non c'è più: i suoi dati sono stati cancellati.",
	pagina: "La pagina che cercavi non c'è.",
	riservata: "La pagina che cercavi è riservata all'amministratore."
} as const;

export type AvvisoPubblico = keyof typeof AVVISI_PUBBLICI;
export type AvvisoOrganizzatori = keyof typeof AVVISI_ORGANIZZATORI;

/** Il testo dell'avviso indicato nell'indirizzo, se è uno di quelli della tabella. */
export function testoAvviso(tabella: Record<string, string>, avviso: string | null): string | null {
	if (avviso === null || !Object.hasOwn(tabella, avviso)) return null;
	return tabella[avviso];
}
