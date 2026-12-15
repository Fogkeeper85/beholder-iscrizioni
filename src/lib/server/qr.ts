/**
 * QR code del link di iscrizione di un evento, per i volantini (F5.1). Nero su bianco, con il
 * margine bianco previsto dallo standard, così si legge anche stampato piccolo o in bianco e
 * nero. Correzione d'errore "M" (circa il 15%): basta per la carta un po' rovinata.
 */
import QRCode from 'qrcode';
import { indirizzoPubblico } from '#lib/server/configurazione.ts';

const OPZIONI = { errorCorrectionLevel: 'M', margin: 4 } as const;

/** Link pubblico del modulo di un evento: la facciata se c'è, altrimenti l'origine dell'app. */
export function linkEvento(slug: string, origine: string): string {
	return `${indirizzoPubblico(origine).replace(/\/+$/, '')}/e/${encodeURIComponent(slug)}`;
}

/** QR in SVG: resta nitido a qualsiasi dimensione di stampa. */
export function qrSvg(testo: string): Promise<string> {
	return QRCode.toString(testo, { ...OPZIONI, type: 'svg' });
}

/** QR in PNG da 1200 px di lato: abbastanza per un volantino A4 stampato. */
export function qrPng(testo: string): Promise<Buffer> {
	return QRCode.toBuffer(testo, { ...OPZIONI, type: 'png', width: 1200 });
}

/** Nome del file da scaricare, es. "qr-duemiglia-2027.png". */
export function nomeFileQr(slug: string, estensione: 'svg' | 'png'): string {
	const pulito = slug.replace(/[^a-z0-9-]/gi, '') || 'evento';
	return `qr-${pulito}.${estensione}`;
}
