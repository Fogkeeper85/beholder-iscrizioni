/**
 * Testi delle email (§ 6.4): italiano semplice, un solo link per email, scritto per intero
 * (mai accorciato), mai richieste di password o pagamenti. Le email con un link avvisano che,
 * aperto il link, la barra del browser mostra l'indirizzo del server (…ts.net) e che è normale.
 *
 * Qui stanno le email con il link di conferma (F2.3); riepilogo, lista d'attesa, promemoria e
 * scadenza arrivano con F2.4 e F2.5, la revisione dei testi con F2.8.
 */
import { formatIntervallo } from '#lib/format.ts';
import type { Percorso } from '#lib/modulo/campi.ts';
import { SOGLIE } from '../configurazione';

/** Dati dell'evento che servono alle email. */
export interface EventoEmail {
	nome: string;
	dataInizio: Date;
	dataFine: Date;
	luogo: string;
}

/** Testo sicuro dentro l'HTML. */
export function esc(testo: string): string {
	return testo
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/** "un giorno", "4 giorni". */
function nGiorni(n: number): string {
	return n === 1 ? 'un giorno' : `${n} giorni`;
}

const FIRMA = 'Amici del Beholder · info@amicidelbeholder.it';

interface Parti {
	/** Paragrafi prima del link, già in HTML sicuro. */
	prima: string[];
	/** L'unico link dell'email, con la frase che lo introduce. */
	link?: { indirizzo: string; invito: string };
	/** Paragrafi dopo il link, già in HTML sicuro. */
	dopo?: string[];
}

const paragrafo = (testo: string) => `<p style="margin:0 0 16px">${testo}</p>`;

/** Impaginazione comune: paragrafi, al massimo un link scritto per intero, firma. */
function impagina({ prima, link, dopo = [] }: Parti): string {
	const corpo = prima.map(paragrafo);
	if (link) {
		const indirizzo = esc(link.indirizzo);
		corpo.push(
			`<p style="margin:0 0 8px">${link.invito}</p>`,
			`<p style="margin:0 0 24px;font-size:18px;font-weight:bold;word-break:break-all"><a href="${indirizzo}" style="color:#5a2d82">${indirizzo}</a></p>`
		);
	}
	corpo.push(...dopo.map(paragrafo));
	return [
		'<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"></head>',
		'<body style="margin:0;padding:24px;background:#f6f1e7;color:#27222b;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">',
		'<div style="max-width:560px;margin:0 auto;background:#fffdf8;border:1px solid #cfc4b6;border-radius:8px;padding:24px">',
		...corpo,
		`<p style="margin:24px 0 0;color:#645c6b;font-size:14px">${esc(FIRMA)}</p>`,
		'</div></body></html>'
	].join('\n');
}

/** "«Nome», sabato 06/03/2027 dalle 14:30 alle 18:30, a Luogo". */
function quandoDove(evento: EventoEmail): string {
	const dove = evento.luogo ? `, a ${esc(evento.luogo)}` : '';
	return `«${esc(evento.nome)}», ${esc(formatIntervallo(evento.dataInizio, evento.dataFine))}${dove}`;
}

/** Avviso sull'indirizzo che compare nel browser dopo il clic, se diverso da quello del link. */
function avvisoIndirizzo(link: string, hostApp: string): string | null {
	let hostLink: string;
	try {
		hostLink = new URL(link).host;
	} catch {
		return null;
	}
	if (!hostApp || hostApp === hostLink) return null;
	return `Aperto il link, nella barra del browser l'indirizzo diventa ${esc(hostApp)}: è normale, è il computer su cui gira il nostro sistema di iscrizione.`;
}

export interface DatiLinkConferma {
	percorso: Percorso;
	evento: EventoEmail;
	codice: string;
	/** Link completo alla pagina di conferma. */
	link: string;
	/** Host dell'app (es. "iscrizioni.mora-deneb.ts.net"), per l'avviso sulla barra del browser. */
	hostApp: string;
	nomePartecipante: string;
	cognomePartecipante: string;
	/** Nome di chi riceve l'email: il genitore (A, B) o l'adulto (D). */
	nomeDestinatario: string;
	/** Promemoria del pianificatore: giorni che restano prima della scadenza. */
	promemoria?: { giorniRimasti: number };
}

export interface TestoEmail {
	oggetto: string;
	html: string;
}

/** Prima email dopo il modulo: il link per confermare (A, D) o autorizzare (B). */
export function emailLinkConferma(dati: DatiLinkConferma): TestoEmail {
	const giorni = dati.promemoria?.giorniRimasti ?? SOGLIE.scadenzaDopoGiorni;
	const partecipante = esc(`${dati.nomePartecipante} ${dati.cognomePartecipante}`);
	const evento = quandoDove(dati.evento);
	const avviso = avvisoIndirizzo(dati.link, dati.hostApp);
	const codice = `Codice dell'iscrizione: <strong>${esc(dati.codice)}</strong> (ti serve solo se ci scrivi).`;
	const saluto = `Ciao ${esc(dati.nomeDestinatario)},`;

	let oggetto: string;
	let paragrafi: string[];
	let invito: string;
	let chiusura: string;

	switch (dati.percorso) {
		case 'A':
			oggetto = `Conferma l'iscrizione di ${dati.nomePartecipante} a ${dati.evento.nome}`;
			paragrafi = [
				saluto,
				`abbiamo ricevuto l'iscrizione di ${partecipante} a ${evento}.`,
				`L'iscrizione vale solo dopo la tua conferma: finché non confermi il posto non è tenuto.`
			];
			invito = `Per confermare apri questo link entro ${nGiorni(giorni)}:`;
			chiusura = `Se non hai fatto tu questa iscrizione, ignora l'email: senza conferma scade da sola tra ${nGiorni(giorni)} e i dati vengono cancellati.`;
			break;
		case 'B':
			oggetto = `${dati.nomePartecipante} si è iscritto/a a ${dati.evento.nome}: serve la tua autorizzazione`;
			paragrafi = [
				saluto,
				`${partecipante} si è iscritto/a da solo/a a ${evento} e ha indicato te come genitore.`,
				`L'iscrizione vale solo se la autorizzi. Dal link ci dici anche se possiamo fare foto e video e come torna a casa alla fine dell'evento.`
			];
			invito = `Per autorizzare apri questo link entro ${nGiorni(giorni)}:`;
			chiusura = `Se non sai nulla di questa iscrizione o non sei il genitore, ignora l'email: senza autorizzazione scade da sola tra ${nGiorni(giorni)} e i dati vengono cancellati. Potremmo telefonarti per una verifica.`;
			break;
		case 'D':
			oggetto = `Conferma la tua iscrizione a ${dati.evento.nome}`;
			paragrafi = [
				saluto,
				`abbiamo ricevuto la tua iscrizione a ${evento}.`,
				`L'iscrizione vale solo dopo la tua conferma: finché non confermi il posto non è tenuto.`
			];
			invito = `Per confermare apri questo link entro ${nGiorni(giorni)}:`;
			chiusura = `Se non ti sei iscritto tu, ignora l'email: senza conferma l'iscrizione scade da sola tra ${nGiorni(giorni)} e i dati vengono cancellati.`;
			break;
	}

	if (dati.promemoria) {
		const rimasti = dati.promemoria.giorniRimasti;
		oggetto = `Promemoria: ${oggetto.charAt(0).toLowerCase()}${oggetto.slice(1)}`;
		paragrafi.splice(
			1,
			0,
			`non abbiamo ancora ricevuto ${dati.percorso === 'B' ? "l'autorizzazione" : 'la conferma'}: ${rimasti === 1 ? 'resta un giorno' : `restano ${rimasti} giorni`}, poi l'iscrizione scade.`
		);
		paragrafi[2] = paragrafi[2].charAt(0).toUpperCase() + paragrafi[2].slice(1);
		invito = `Il link è sempre lo stesso: aprilo entro ${nGiorni(rimasti)}.`;
	}
	const dopo = [avviso, codice, chiusura].filter((p): p is string => p !== null);
	return {
		oggetto,
		html: impagina({ prima: paragrafi, link: { indirizzo: dati.link, invito }, dopo })
	};
}

/** Dati dell'evento per il riepilogo: anche cosa portare e il telefono del referente. */
export interface EventoRiepilogo extends EventoEmail {
	cosaPortare: string;
	telefonoReferente: string;
}

export type EsitoEmail = 'confermata' | 'attesa' | 'promossa';

export interface DatiEsito {
	esito: EsitoEmail;
	percorso: Percorso;
	evento: EventoRiepilogo;
	codice: string;
	nomePartecipante: string;
	cognomePartecipante: string;
	/** Nome (o nomi) di chi riceve l'email. */
	nomeDestinatario: string;
}

/**
 * Email dopo la conferma dal link (riepilogo o lista d'attesa) e quando si libera un posto
 * (risalita automatica dalla lista d'attesa). Nessun link: per annullare si risponde.
 */
export function emailEsito(dati: DatiEsito): TestoEmail {
	const adulto = dati.percorso === 'D';
	const partecipante = esc(`${dati.nomePartecipante} ${dati.cognomePartecipante}`);
	const di = adulto ? 'la tua iscrizione' : `l'iscrizione di ${partecipante}`;
	const evento = quandoDove(dati.evento);
	const saluto = `Ciao ${esc(dati.nomeDestinatario)},`;
	const codice = `Codice dell'iscrizione: <strong>${esc(dati.codice)}</strong>.`;

	const dettagli: string[] = [];
	if (dati.evento.cosaPortare) dettagli.push(`Cosa portare: ${esc(dati.evento.cosaPortare)}.`);
	dettagli.push(
		adulto
			? "All'ingresso ti diciamo a quale tavolo giocherai."
			: "All'ingresso vi diciamo a quale tavolo giocherà."
	);
	if (dati.evento.telefonoReferente) {
		dettagli.push(
			`Per qualsiasi cosa il giorno dell'evento: ${esc(dati.evento.telefonoReferente)}.`
		);
	}
	const disdetta = adulto
		? "Se non puoi più venire rispondi a questa email: il posto passa a chi è in lista d'attesa."
		: "Se non potete più venire rispondete a questa email: il posto passa a chi è in lista d'attesa.";

	switch (dati.esito) {
		case 'confermata':
			return {
				oggetto: adulto
					? `Iscrizione confermata: ${dati.evento.nome}`
					: `Iscrizione confermata: ${dati.nomePartecipante} a ${dati.evento.nome}`,
				html: impagina({
					prima: [saluto, `${di} a ${evento} è confermata: il posto c'è.`, ...dettagli],
					dopo: [disdetta, codice]
				})
			};
		case 'promossa':
			return {
				oggetto: adulto
					? `Si è liberato un posto: ${dati.evento.nome}`
					: `Si è liberato un posto: ${dati.nomePartecipante} a ${dati.evento.nome}`,
				html: impagina({
					prima: [
						saluto,
						`si è liberato un posto: ${di} a ${evento}, che era in lista d'attesa, ora è confermata.`,
						...dettagli
					],
					dopo: [disdetta, codice]
				})
			};
		case 'attesa':
			return {
				oggetto: adulto
					? `Lista d'attesa: ${dati.evento.nome}`
					: `Lista d'attesa: ${dati.nomePartecipante} a ${dati.evento.nome}`,
				html: impagina({
					prima: [
						saluto,
						`abbiamo ricevuto la conferma, ma i posti per ${evento} sono già tutti presi: ${di} è in lista d'attesa.`,
						`Se si libera un posto lo assegniamo in ordine di conferma e ${adulto ? 'ti' : 'vi'} scriviamo subito: non serve fare nulla.`
					],
					dopo: [
						adulto
							? "Se non ti interessa più rispondi a questa email, così togliamo l'iscrizione."
							: "Se non vi interessa più rispondete a questa email, così togliamo l'iscrizione.",
						codice
					]
				})
			};
	}
}

export interface DatiScaduta {
	percorso: Percorso;
	evento: EventoEmail;
	codice: string;
	nomePartecipante: string;
	cognomePartecipante: string;
	nomeDestinatario: string;
	/** Link alla pagina dell'evento per rifare l'iscrizione; null se le iscrizioni sono chiuse. */
	linkEvento: string | null;
}

/** Iscrizione scaduta senza conferma (§ 6.2, punto 4), con il link per rifarla se si può. */
export function emailScaduta(dati: DatiScaduta): TestoEmail {
	const adulto = dati.percorso === 'D';
	const di = adulto
		? 'la tua iscrizione'
		: `l'iscrizione di ${esc(`${dati.nomePartecipante} ${dati.cognomePartecipante}`)}`;
	const conferma = dati.percorso === 'B' ? "l'autorizzazione" : 'la conferma';
	const prima = [
		`Ciao ${esc(dati.nomeDestinatario)},`,
		`non abbiamo ricevuto ${conferma} entro ${nGiorni(SOGLIE.scadenzaDopoGiorni)}, quindi ${di} a ${quandoDove(dati.evento)} è scaduta e i dati verranno cancellati.`
	];
	const codice = `Codice dell'iscrizione scaduta: ${esc(dati.codice)}.`;
	const oggetto = adulto
		? `Iscrizione scaduta: ${dati.evento.nome}`
		: `Iscrizione scaduta: ${dati.nomePartecipante} a ${dati.evento.nome}`;
	if (!dati.linkEvento) {
		return {
			oggetto,
			html: impagina({
				prima,
				dopo: ['Le iscrizioni a questo evento ora sono chiuse: ti aspettiamo al prossimo.', codice]
			})
		};
	}
	return {
		oggetto,
		html: impagina({
			prima,
			link: {
				indirizzo: dati.linkEvento,
				invito: `Se ${adulto ? 'vuoi' : 'volete'} ancora partecipare si può rifare l'iscrizione da qui, finché ci sono posti:`
			},
			dopo: [codice]
		})
	};
}
