import { formatIntervallo } from '#lib/format.ts';
import { conElenchi } from '#lib/server/errori.ts';
import { evento } from '#lib/server/eventi/eventi.ts';
import { iscrizioniEvento } from '#lib/server/iscrizioni/iscrizioni.ts';
import { fotoInBreve, uscitaDi } from '#lib/server/iscrizioni/presenze.ts';
import { etaAllEvento } from '#lib/server/iscrizioni/registro.ts';
import { partecipanti, tavoliEvento } from '#lib/server/tavoli/tavoli.ts';
import { aEventiOrganizzatori } from '#lib/server/rimandi.ts';
import type { PageServerLoad } from './$types';

/**
 * Liste per tavolo (F4.4), da guardare sul telefono o stampare per i master: nome, età, uscita a
 * fine evento e consenso su foto e video. Niente telefoni su carta: sono nella pagina Presenze.
 */
export const load: PageServerLoad = async ({ params }) => {
	const trovato = await conElenchi(() => evento(params.id), "leggere l'evento");
	if (!trovato) aEventiOrganizzatori('evento');
	const [tavoli, iscrizioni] = await conElenchi(
		() => Promise.all([tavoliEvento(trovato.id), iscrizioniEvento(trovato.id)]),
		'leggere tavoli e iscrizioni'
	);
	const confronto = new Intl.Collator('it', { sensitivity: 'base' });
	const persone = partecipanti(iscrizioni)
		.sort(
			(a, b) =>
				confronto.compare(a.cognomePartecipante, b.cognomePartecipante) ||
				confronto.compare(a.nomePartecipante, b.nomePartecipante)
		)
		.map((i) => ({
			id: i.id,
			tavoloId: i.tavoloId,
			nome: `${i.nomePartecipante} ${i.cognomePartecipante}`.trim() || '(senza nome)',
			eta: etaAllEvento(i, trovato),
			uscita: uscitaDi(i),
			foto: fotoInBreve(typeof i.campi.FotoVideo === 'string' ? i.campi.FotoVideo : '')
		}));
	const ids = new Set(tavoli.map((t) => t.id));
	return {
		evento: {
			id: trovato.id,
			nome: trovato.nome,
			quando: formatIntervallo(trovato.dataInizio, trovato.dataFine)
		},
		tavoli: tavoli.map((t) => ({
			id: t.id,
			nome: t.nome,
			master: t.master,
			posti: t.posti,
			persone: persone.filter((p) => p.tavoloId === t.id)
		})),
		senzaTavolo: persone.filter((p) => !p.tavoloId || !ids.has(p.tavoloId))
	};
};
