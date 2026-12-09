/**
 * Invio delle email da info@amicidelbeholder.it tramite Microsoft Graph (§ 4.3).
 *
 * Ogni messaggio nasce come bozza con la categoria dell'evento ("Beholder: <slug>") e poi
 * viene inviato: così la copia in "Posta inviata" porta la categoria, e 30 giorni dopo
 * l'evento il pianificatore la ritrova e la cancella (F2.5). Il permesso viene dal RBAC di
 * Exchange per le applicazioni (Application Mail.ReadWrite e Mail.Send sulla sola casella
 * info@). Nei log finiscono solo il tipo di email e il codice dell'iscrizione.
 */
import { CASELLA_MITTENTE } from '$app/env/private';
import { graph } from '../graph/client';
import { ErroreConfigurazione } from '../graph/token';

export interface Email {
	/** Destinatari (di solito uno). */
	a: string[];
	oggetto: string;
	html: string;
	/** Categoria Outlook, es. "Beholder: duemiglia-2027". */
	categoria: string;
}

/** Categoria delle email di un evento, usata per ritrovarle e cancellarle (§ 4.3). */
export function categoriaEvento(slug: string): string {
	return `Beholder: ${slug}`;
}

function casella(): string {
	if (!CASELLA_MITTENTE) {
		throw new ErroreConfigurazione('Variabile CASELLA_MITTENTE non impostata.');
	}
	return encodeURIComponent(CASELLA_MITTENTE);
}

/** Crea la bozza e la invia. Se l'invio fallisce prova a togliere la bozza, poi rilancia. */
export async function inviaEmail(email: Email): Promise<void> {
	const percorso = `/users/${casella()}/messages`;
	const bozza = await graph<{ id: string }>('POST', percorso, {
		corpo: {
			subject: email.oggetto,
			body: { contentType: 'HTML', content: email.html },
			toRecipients: email.a.map((address) => ({ emailAddress: { address } })),
			categories: [email.categoria]
		}
	});
	const indirizzoBozza = `${percorso}/${encodeURIComponent(bozza.id)}`;
	try {
		await graph('POST', `${indirizzoBozza}/send`);
	} catch (errore) {
		// La bozza contiene dati personali: non deve restare nella casella
		await graph('DELETE', indirizzoBozza).catch(() => undefined);
		throw errore;
	}
}
