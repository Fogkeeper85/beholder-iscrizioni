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

/*
 * Colori della locanda (vedi docs/GRAFICA.md): testata scura come la parete con il nome in oro,
 * corpo color pergamena con inchiostro scuro, link in rosso bruno. Contrasti misurati: testo
 * 15:1, link 8,5:1, firma 7,9:1, nome sulla testata 12:1. Niente immagini: molti programmi di
 * posta le bloccano. Lo sfondo sta su un riquadro e non solo sul body, che Gmail ignora.
 */
const COLORI = {
	parete: '#2a180d',
	oro: '#f6d79a',
	pergamena: '#fbf3e0',
	bordo: '#8a6a48',
	inchiostro: '#2b1a0e',
	link: '#7a2e18',
	firma: '#5e4630'
};

/** Impaginazione comune: paragrafi, al massimo un link scritto per intero, firma. */
function impagina({ prima, link, dopo = [] }: Parti): string {
	const corpo = prima.map(paragrafo);
	if (link) {
		const indirizzo = esc(link.indirizzo);
		corpo.push(
			`<p style="margin:0 0 8px">${link.invito}</p>`,
			`<p style="margin:0 0 24px;font-size:18px;font-weight:bold;word-break:break-all"><a href="${indirizzo}" style="color:${COLORI.link}">${indirizzo}</a></p>`
		);
	}
	corpo.push(...dopo.map(paragrafo));
	return [
		'<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"></head>',
		`<body style="margin:0;padding:0;background:${COLORI.parete}">`,
		`<div style="background:${COLORI.parete};padding:24px 12px;color:${COLORI.inchiostro};font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">`,
		`<div style="max-width:560px;margin:0 auto;background:${COLORI.pergamena};border:2px solid ${COLORI.bordo};border-radius:8px;overflow:hidden">`,
		`<p style="margin:0;padding:14px 24px;background:${COLORI.parete};border-bottom:2px solid ${COLORI.bordo};color:${COLORI.oro};font-family:Georgia,'Times New Roman',serif;font-size:20px;letter-spacing:1px">Amici del Beholder</p>`,
		'<div style="padding:24px">',
		...corpo,
		`<p style="margin:24px 0 0;color:${COLORI.firma};font-size:14px">${esc(FIRMA)}</p>`,
		'</div></div></div></body></html>'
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

/** Prima email dopo il modulo (A, D: conferma; B: autorizzazione) e il suo promemoria. */
export function emailLinkConferma(dati: DatiLinkConferma): TestoEmail {
	const giorni = dati.promemoria?.giorniRimasti ?? SOGLIE.scadenzaDopoGiorni;
	const b = dati.percorso === 'B';
	const adulto = dati.percorso === 'D';
	const partecipante = esc(`${dati.nomePartecipante} ${dati.cognomePartecipante}`);
	const evento = quandoDove(dati.evento);
	const avviso = avvisoIndirizzo(dati.link, dati.hostApp);
	const codice = `Codice dell'iscrizione: <strong>${esc(dati.codice)}</strong> (ti serve solo se ci scrivi).`;
	const conferma = b ? "l'autorizzazione" : 'la conferma';

	// Che cosa è successo, detto una volta sola
	const fatto = b
		? `${partecipante} si è iscritto/a da solo/a a ${evento} e ha indicato te come genitore`
		: adulto
			? `la tua iscrizione a ${evento}`
			: `l'iscrizione di ${partecipante} a ${evento}`;
	const intro = dati.promemoria
		? `ti ricordiamo ${b ? 'che ' : ''}${fatto}: non abbiamo ancora ricevuto ${conferma} e ${giorni === 1 ? 'resta un giorno' : `restano ${giorni} giorni`}, poi l'iscrizione scade.`
		: b
			? `${fatto}.`
			: `abbiamo ricevuto ${fatto}.`;
	const valore = b
		? "L'iscrizione vale solo se la autorizzi. Dal link ci dici anche se possiamo fare foto e video e come torna a casa alla fine dell'evento."
		: "L'iscrizione vale solo dopo la tua conferma: finché non confermi il posto non è tenuto.";
	const invito = dati.promemoria
		? `Il link è sempre lo stesso: aprilo entro ${nGiorni(giorni)}.`
		: `Per ${b ? 'autorizzare' : 'confermare'} apri questo link entro ${nGiorni(giorni)}:`;
	const chiusura = b
		? `Se non sai nulla di questa iscrizione o non sei il genitore, ignora l'email: senza autorizzazione scade da sola tra ${nGiorni(giorni)} e i dati verranno cancellati. Potremmo telefonarti per una verifica.`
		: `Se non hai fatto tu questa iscrizione, ignora l'email: senza conferma scade da sola tra ${nGiorni(giorni)} e i dati verranno cancellati.`;

	const nome = dati.nomePartecipante;
	const titolo = dati.evento.nome;
	const oggetto = b
		? dati.promemoria
			? `Promemoria: serve la tua autorizzazione per ${nome} a ${titolo}`
			: `${nome} si è iscritto/a a ${titolo}: serve la tua autorizzazione`
		: `${dati.promemoria ? 'Promemoria: conferma' : 'Conferma'} ${adulto ? 'la tua iscrizione' : `l'iscrizione di ${nome}`} a ${titolo}`;

	const dopo = [avviso, codice, chiusura].filter((p): p is string => p !== null);
	return {
		oggetto,
		html: impagina({
			prima: [`Ciao ${esc(dati.nomeDestinatario)},`, intro, valore],
			link: { indirizzo: dati.link, invito },
			dopo
		})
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
						`abbiamo ricevuto ${dati.percorso === 'B' ? "l'autorizzazione" : 'la conferma'}, ma i posti per ${evento} sono già tutti presi: ${di} è in lista d'attesa.`,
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

export interface DatiAnnullata {
	percorso: Percorso;
	evento: EventoEmail;
	codice: string;
	nomePartecipante: string;
	cognomePartecipante: string;
	nomeDestinatario: string;
	/** Il nome che ha scritto l'organizzatore che ha annullato. */
	annullataDa: string;
}

/** Iscrizione annullata da un organizzatore (F3.2): da chi, senza link; per chiarimenti si risponde. */
export function emailAnnullata(dati: DatiAnnullata): TestoEmail {
	const adulto = dati.percorso === 'D';
	const di = adulto
		? 'la tua iscrizione'
		: `l'iscrizione di ${esc(`${dati.nomePartecipante} ${dati.cognomePartecipante}`)}`;
	return {
		oggetto: adulto
			? `Iscrizione annullata: ${dati.evento.nome}`
			: `Iscrizione annullata: ${dati.nomePartecipante} a ${dati.evento.nome}`,
		html: impagina({
			prima: [
				`Ciao ${esc(dati.nomeDestinatario)},`,
				`${di} a ${quandoDove(dati.evento)} è stata annullata da ${esc(dati.annullataDa)}, a nome degli organizzatori degli Amici del Beholder.`,
				adulto
					? 'Se pensi che sia un errore o vuoi saperne di più, rispondi a questa email.'
					: 'Se pensate che sia un errore o volete saperne di più, rispondete a questa email.'
			],
			dopo: [`Codice dell'iscrizione: ${esc(dati.codice)}.`]
		})
	};
}
