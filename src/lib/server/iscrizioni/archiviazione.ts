/**
 * Archiviazione e cancellazione anticipata (F3.4, § 9 delle istruzioni).
 *
 * - `archiviaEvento`: cancella le iscrizioni dell'evento (con `cancellaIscrizione`, che prima
 *   svuota i dati personali) e le email con la sua categoria, poi lo segna "Archiviato". La usano
 *   il giro, 30 giorni dopo la fine, e l'amministratore quando vuole farlo prima.
 * - `ripulisciArchiviato`: rete di sicurezza del giro per gli eventi già archiviati che hanno
 *   ancora iscrizioni (fino a F3.4 "Archivia" cambiava solo lo stato e non cancellava nulla).
 * - `cancellaDatiIscrizione`: l'amministratore cancella subito una sola iscrizione senza posto,
 *   con le sue email (per esempio su richiesta della famiglia).
 *
 * Tutto nella fila dell'evento, come le conferme. Nei log solo codici e id.
 */
import { ELENCHI } from '../elenchi/colonne';
import { aggiornaRiga } from '../elenchi/elenchi';
import { cancellaEmailConCategoria, cancellaEmailConCodice, categoriaEvento } from '../email/invio';
import type { Evento } from '../eventi/eventi';
import { cancellaIscrizione, iscrizioniEvento, occupaPosto } from './iscrizioni';
import { inSequenza } from './sequenza';

export interface EsitoCancellazione {
	righe: number;
	email: number;
}

async function cancellaTutto(evento: Evento): Promise<EsitoCancellazione> {
	const iscrizioni = await iscrizioniEvento(evento.id);
	for (const iscrizione of iscrizioni) await cancellaIscrizione(iscrizione.id);
	const email = await cancellaEmailConCategoria(categoriaEvento(evento.slug));
	return { righe: iscrizioni.length, email };
}

/** Cancella iscrizioni ed email dell'evento, poi lo archivia (solo se tutto è andato). */
export async function archiviaEvento(evento: Evento): Promise<EsitoCancellazione> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const esito = await cancellaTutto(evento);
		await aggiornaRiga(ELENCHI.eventi, evento.id, { Stato: 'Archiviato' });
		console.log(
			`[archiviazione] Evento ${evento.id} archiviato: cancellate ${esito.righe} iscrizioni e ${esito.email} email.`
		);
		return esito;
	});
}

/** Evento già archiviato con iscrizioni rimaste: le cancella, con le email. Null se è già pulito. */
export async function ripulisciArchiviato(evento: Evento): Promise<EsitoCancellazione | null> {
	return inSequenza(`evento-${evento.id}`, async () => {
		if ((await iscrizioniEvento(evento.id)).length === 0) return null;
		const esito = await cancellaTutto(evento);
		console.log(
			`[archiviazione] Evento ${evento.id} già archiviato: cancellate ${esito.righe} iscrizioni rimaste e ${esito.email} email.`
		);
		return esito;
	});
}

export type EsitoCancellaDati =
	{ esito: 'fatto'; email: number } | { esito: 'non trovata' } | { esito: 'ha il posto' };

/**
 * Cancella subito una iscrizione e le email che la riguardano. Non per chi ha il posto: prima si
 * annulla (così la famiglia viene avvisata e la lista d'attesa risale).
 */
export async function cancellaDatiIscrizione(
	evento: Evento,
	id: string
): Promise<EsitoCancellaDati> {
	return inSequenza(`evento-${evento.id}`, async () => {
		const iscrizione = (await iscrizioniEvento(evento.id)).find((i) => i.id === id);
		if (!iscrizione) return { esito: 'non trovata' };
		if (occupaPosto(iscrizione)) return { esito: 'ha il posto' };
		await cancellaIscrizione(iscrizione.id);
		const email = await cancellaEmailConCodice(categoriaEvento(evento.slug), iscrizione.codice);
		console.log(
			`[archiviazione] ${iscrizione.codice} (riga ${iscrizione.id}): dati cancellati in anticipo, con ${email} email.`
		);
		return { esito: 'fatto', email };
	});
}
