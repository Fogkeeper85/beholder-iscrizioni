/**
 * Parte "Entra ID" del finto servizio (F1.3): imita l'accesso degli organizzatori con OpenID
 * Connect. La pagina di autorizzazione mostra tre utenti di prova (amministratore,
 * organizzatore, estraneo senza ruolo); scelto l'utente, rimanda all'app con un codice; lo
 * scambio del codice verifica PKCE e restituisce un id_token firmato RS256 con una chiave
 * generata all'avvio, pubblicata sul percorso delle chiavi come fa Microsoft.
 *
 * Solo sintassi TypeScript "cancellabile" (lo esegue Node direttamente). Nessun import di
 * SvelteKit.
 */
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface UtenteFinto {
	id: string;
	nome: string;
	email: string;
	ruoli: string[];
}

export const UTENTI_FINTI: UtenteFinto[] = [
	{ id: 'admin', nome: 'Manuel Finto', email: 'manuel@finto.test', ruoli: ['Amministratore'] },
	{ id: 'orga', nome: 'Orga Finta', email: 'orga@finto.test', ruoli: ['Organizzatore'] },
	{ id: 'estraneo', nome: 'Estraneo Finto', email: 'estraneo@finto.test', ruoli: [] }
];

interface CodiceEmesso {
	utente: UtenteFinto;
	nonce: string;
	challenge: string;
	redirect: string;
	clientId: string;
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

function sfuggi(testo: string): string {
	return testo.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

/** Crea il gestore delle richieste di accesso, da aggiungere a `FintoGraph.gestori`. */
export async function creaFintoEntra(origine: string) {
	const { privateKey, publicKey } = await generateKeyPair('RS256');
	const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'finto-1', use: 'sig', alg: 'RS256' };
	const codici = new Map<string, CodiceEmesso>();
	let contatore = 0;

	return async function gestisci(
		richiesta: IncomingMessage,
		risposta: ServerResponse
	): Promise<boolean> {
		const url = new URL(richiesta.url ?? '/', origine);
		const m = /^\/login\/([^/]+)\/(.+)$/.exec(url.pathname);
		if (!m) return false;
		const tenant = m[1];
		const resto = m[2];
		const emittente = `${origine}/login/${tenant}/v2.0`;

		// Chiavi pubbliche
		if (resto === 'discovery/v2.0/keys' && richiesta.method === 'GET') {
			risposta.writeHead(200, { 'content-type': 'application/json' });
			risposta.end(JSON.stringify({ keys: [jwk] }));
			return true;
		}

		// Pagina di autorizzazione: scelta dell'utente di prova
		if (resto === 'oauth2/v2.0/authorize' && richiesta.method === 'GET') {
			const p = url.searchParams;
			const nascosti = ['client_id', 'redirect_uri', 'state', 'nonce', 'code_challenge']
				.map((n) => `<input type="hidden" name="${n}" value="${sfuggi(p.get(n) ?? '')}">`)
				.join('');
			const scelte = UTENTI_FINTI.map(
				(u) =>
					`<button type="submit" name="utente" value="${u.id}">${sfuggi(u.nome)} (${u.ruoli.join(', ') || 'nessun ruolo'})</button>`
			).join('<br>');
			risposta.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
			risposta.end(
				`<!doctype html><html lang="it"><title>Finto accesso Microsoft</title><body>` +
					`<h1>Finto accesso Microsoft</h1><form method="GET" action="/login/${tenant}/finto-scelta">${nascosti}${scelte}<br>` +
					`<button type="submit" name="annulla" value="1">Annulla</button></form></body></html>`
			);
			return true;
		}

		// Scelta fatta: si torna all'app con il codice (o con l'errore di annullamento)
		if (resto === 'finto-scelta' && richiesta.method === 'GET') {
			const p = url.searchParams;
			const ritorno = new URL(p.get('redirect_uri') ?? '/');
			ritorno.searchParams.set('state', p.get('state') ?? '');
			if (p.get('annulla')) {
				ritorno.searchParams.set('error', 'access_denied');
			} else {
				const utente = UTENTI_FINTI.find((u) => u.id === p.get('utente'));
				if (!utente) {
					risposta.writeHead(400);
					risposta.end('utente sconosciuto');
					return true;
				}
				const codice = `codice-${++contatore}`;
				codici.set(codice, {
					utente,
					nonce: p.get('nonce') ?? '',
					challenge: p.get('code_challenge') ?? '',
					redirect: p.get('redirect_uri') ?? '',
					clientId: p.get('client_id') ?? ''
				});
				ritorno.searchParams.set('code', codice);
			}
			risposta.writeHead(303, { location: ritorno.toString() });
			risposta.end();
			return true;
		}

		// Token: dell'app (client credentials) oppure scambio del codice con l'id_token
		if (resto === 'oauth2/v2.0/token' && richiesta.method === 'POST') {
			const corpo = new URLSearchParams(await leggiCorpo(richiesta));
			const rifiuta = (codice: string) => {
				risposta.writeHead(400, { 'content-type': 'application/json' });
				risposta.end(JSON.stringify({ error: codice }));
				return true;
			};
			if (corpo.get('grant_type') === 'client_credentials') {
				if (!corpo.get('client_id') || !corpo.get('client_secret'))
					return rifiuta('invalid_request');
				risposta.writeHead(200, { 'content-type': 'application/json' });
				risposta.end(
					JSON.stringify({ token_type: 'Bearer', expires_in: 3600, access_token: 'token-finto' })
				);
				return true;
			}
			if (corpo.get('grant_type') !== 'authorization_code')
				return rifiuta('unsupported_grant_type');
			const emesso = codici.get(corpo.get('code') ?? '');
			if (!emesso) return rifiuta('invalid_grant');
			codici.delete(corpo.get('code') ?? '');
			if (corpo.get('redirect_uri') !== emesso.redirect) return rifiuta('invalid_grant');
			if (corpo.get('client_id') !== emesso.clientId || !corpo.get('client_secret')) {
				return rifiuta('invalid_client');
			}
			const atteso = createHash('sha256')
				.update(corpo.get('code_verifier') ?? '')
				.digest('base64url');
			if (atteso !== emesso.challenge) return rifiuta('invalid_grant');

			const idToken = await new SignJWT({
				name: emesso.utente.nome,
				preferred_username: emesso.utente.email,
				oid: `oid-${emesso.utente.id}`,
				tid: tenant,
				nonce: emesso.nonce,
				...(emesso.utente.ruoli.length > 0 ? { roles: emesso.utente.ruoli } : {})
			})
				.setProtectedHeader({ alg: 'RS256', kid: 'finto-1', typ: 'JWT' })
				.setIssuer(emittente)
				.setAudience(emesso.clientId)
				.setSubject(`sub-${emesso.utente.id}`)
				.setIssuedAt()
				.setExpirationTime('1h')
				.sign(privateKey);

			risposta.writeHead(200, { 'content-type': 'application/json' });
			risposta.end(
				JSON.stringify({
					token_type: 'Bearer',
					expires_in: 3600,
					access_token: 'accesso-finto',
					id_token: idToken
				})
			);
			return true;
		}

		return false;
	};
}
