/**
 * I campi del modulo di iscrizione, in un solo posto (§ 6.3 delle istruzioni di progetto).
 *
 * Per aggiungere, togliere o riformulare un campo si cambia SOLO questo file: le pagine del
 * modulo, la pagina di conferma, la validazione e la scrittura in SharePoint si costruiscono da
 * qui. Se il campo nuovo va salvato, indicare in `colonna` il nome interno della colonna
 * dell'elenco "Iscrizioni" (da creare prima in SharePoint) e aggiungerla anche a
 * `COLONNE_ISCRIZIONI` in `src/lib/server/elenchi/colonne.ts`, così l'app ne verifica
 * l'esistenza all'avvio.
 *
 * Testi ripresi dal modulo Forms di ottobre 2026 (scheda "Costruzione in Forms"), adattati il
 * 09/12/2026: percorso A per tutti i minori iscritti da un genitore, percorso D per gli adulti,
 * niente turni, niente codice da ricopiare nella conferma.
 *
 * Questo file non contiene logica del server: lo usano anche le pagine nel browser.
 */

/** A: un genitore iscrive un figlio minorenne. B: un 14-17enne si iscrive da solo. D: un adulto. */
export type Percorso = 'A' | 'B' | 'D';

/** Valore scritto nella colonna "Percorso" dell'elenco Iscrizioni. */
export const PERCORSO_IN_SHAREPOINT: Record<Percorso, string> = {
	A: 'A genitore',
	B: 'B ragazzo 14-17',
	D: 'D adulto'
};

/** Quando si compila il campo: nel modulo di iscrizione o nella pagina di conferma dal link. */
export type Momento = 'iscrizione' | 'conferma';

export type TipoCampo = 'testo' | 'email' | 'telefono' | 'scelta' | 'casella';

/** Come appare un campo in un certo percorso. */
export interface UsoCampo {
	momento: Momento;
	/** Id della sezione (vedi SEZIONI) in cui compare. */
	sezione: string;
	etichetta: string;
	aiuto?: string;
	obbligatorio: boolean;
	/** Per le scelte: le opzioni, nell'ordine in cui compaiono. */
	opzioni?: readonly string[];
	/** Per le caselle: il testo accanto alla casella (va spuntata se obbligatoria). */
	testoCasella?: string;
	/** Il testo di aiuto contiene il link all'informativa privacy. */
	linkPrivacy?: boolean;
}

export interface Campo {
	/** Nome del campo nel modulo HTML. */
	id: string;
	tipo: TipoCampo;
	/** Colonna dell'elenco "Iscrizioni" in cui si salva il valore; assente = non si salva. */
	colonna?: string;
	/**
	 * Etichetta neutra per i riepiloghi (pagina di conferma, registro): le etichette del modulo
	 * parlano a chi compila ("Il tuo nome"), il riepilogo lo legge anche il genitore.
	 */
	riepilogo?: string;
	/** Lunghezza massima del testo (SharePoint: 255 per le colonne di testo su una riga). */
	maxLunghezza?: number;
	/** In quali percorsi compare, e come. */
	usi: Partial<Record<Percorso, UsoCampo>>;
}

export interface Sezione {
	id: string;
	titolo: string;
	descrizione?: string;
	/** La descrizione contiene il link all'informativa privacy. */
	linkPrivacy?: boolean;
}

// --- Passo 1, uguale per tutti: da qui l'app sceglie il percorso -----------------------------

export const CHI_FIGLIO = 'Mio figlio o mia figlia';
export const CHI_ME = 'Me stesso o me stessa';

export const PASSO_INIZIALE = {
	chi: {
		id: 'chi',
		etichetta: 'Chi stai iscrivendo?',
		opzioni: [CHI_FIGLIO, CHI_ME]
	},
	dataNascita: {
		id: 'dataNascita',
		etichetta: 'Data di nascita di chi parteciperà',
		aiuto: "Serve per controllare l'età richiesta dall'evento.",
		colonna: 'DataNascita'
	}
} as const;

// --- Opzioni ripetute ------------------------------------------------------------------------

const ESPERIENZA = ['Mai', 'Qualche volta', 'Spesso'] as const;

/** Opzioni su foto e video: nell'ordine sì · solo archivio interno · no (lo usano anche le presenze). */
export const FOTO_MINORE = [
	"Sì, anche per i canali dell'associazione (sito, social)",
	'Solo per l’archivio interno, senza pubblicazione',
	'No, non pubblicate immagini in cui compare'
] as const;

export const FOTO_ADULTO = [
	"Sì, anche per i canali dell'associazione (sito, social)",
	'Solo per l’archivio interno, senza pubblicazione',
	'No, non pubblicate immagini in cui compaio'
] as const;

/** Opzioni per la fine dell'evento (le usa anche la pagina delle presenze). */
export const RITIRO = 'Lo ritiro io o la persona che indico sotto';
export const DA_SOLO = 'Può tornare a casa da solo/a';

const AIUTO_FOTO = 'Scegli liberamente: il no non cambia nulla per la partecipazione.';
const AIUTO_PRIVACY = "Testo completo nell'informativa privacy.";
const DICHIARAZIONE =
	'Dichiaro di esercitare la responsabilità genitoriale e che i dati inseriti sono veri';

// --- Sezioni, per percorso e momento ---------------------------------------------------------

export const SEZIONI: Record<Percorso, Record<Momento, Sezione[]>> = {
	A: {
		iscrizione: [
			{
				id: 'partecipante',
				titolo: 'Il partecipante',
				descrizione: 'Dati di tuo figlio o di tua figlia, che parteciperà.'
			},
			{
				id: 'genitore',
				titolo: 'Il genitore',
				descrizione:
					"Dati di chi esercita la responsabilità genitoriale. All'email indicata arriva il link per confermare l'iscrizione."
			},
			{ id: 'autorizzazioni', titolo: 'Autorizzazioni', linkPrivacy: true }
		],
		conferma: [
			{ id: 'conferma', titolo: 'Conferma', descrizione: "Un solo clic e l'iscrizione è completa." }
		]
	},
	B: {
		iscrizione: [
			{
				id: 'partecipante',
				titolo: 'I tuoi dati',
				descrizione: 'Compila tu: ci vogliono due minuti.'
			},
			{
				id: 'genitore',
				titolo: 'Il tuo genitore',
				descrizione:
					'La tua iscrizione vale solo quando un genitore la conferma. Gli mandiamo una email con un link: avvisalo tu, così non finisce nello spam. Potremmo chiamarlo per una verifica.'
			},
			{ id: 'privacy', titolo: 'Privacy', linkPrivacy: true }
		],
		conferma: [
			{
				id: 'autorizzazione',
				titolo: 'Autorizzazione',
				descrizione:
					'Tuo figlio o tua figlia si è iscritto/a da solo/a. Qui ci dici se sei d’accordo e come gestiamo foto e fine evento.',
				linkPrivacy: true
			}
		]
	},
	D: {
		iscrizione: [
			{ id: 'partecipante', titolo: 'I tuoi dati' },
			{ id: 'privacy', titolo: 'Foto e privacy', linkPrivacy: true }
		],
		conferma: [
			{ id: 'conferma', titolo: 'Conferma', descrizione: "Un solo clic e l'iscrizione è completa." }
		]
	}
};

// --- Campi -----------------------------------------------------------------------------------

export const CAMPI: Campo[] = [
	{
		id: 'nomePartecipante',
		tipo: 'testo',
		colonna: 'NomePartecipante',
		riepilogo: 'Nome del partecipante',
		maxLunghezza: 80,
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Nome del partecipante',
				obbligatorio: true
			},
			B: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Il tuo nome',
				obbligatorio: true
			},
			D: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Il tuo nome',
				obbligatorio: true
			}
		}
	},
	{
		id: 'cognomePartecipante',
		tipo: 'testo',
		colonna: 'CognomePartecipante',
		riepilogo: 'Cognome del partecipante',
		maxLunghezza: 80,
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Cognome del partecipante',
				obbligatorio: true
			},
			B: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Il tuo cognome',
				obbligatorio: true
			},
			D: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Il tuo cognome',
				obbligatorio: true
			}
		}
	},
	{
		id: 'emailPartecipante',
		tipo: 'email',
		colonna: 'EmailRagazzo',
		riepilogo: 'Email del partecipante',
		maxLunghezza: 120,
		usi: {
			B: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'La tua email',
				aiuto: 'Facoltativa: se la metti, mandiamo la conferma anche a te.',
				obbligatorio: false
			},
			D: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'La tua email',
				aiuto: "Controlla che sia scritta bene: qui arriva il link per confermare l'iscrizione.",
				obbligatorio: true
			}
		}
	},
	{
		id: 'cellulare',
		tipo: 'telefono',
		colonna: 'Cellulare',
		riepilogo: 'Cellulare del partecipante',
		maxLunghezza: 30,
		usi: {
			D: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Il tuo cellulare',
				aiuto: "Lo usiamo solo il giorno dell'evento o per una verifica.",
				obbligatorio: true
			}
		}
	},
	{
		id: 'esperienza',
		tipo: 'scelta',
		colonna: 'Esperienza',
		riepilogo: 'Ha già giocato di ruolo',
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Ha già giocato di ruolo?',
				aiuto: 'Ci serve per comporre i tavoli.',
				obbligatorio: true,
				opzioni: ESPERIENZA
			},
			B: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Hai già giocato di ruolo?',
				aiuto: 'Ci serve per comporre i tavoli.',
				obbligatorio: true,
				opzioni: ESPERIENZA
			},
			D: {
				momento: 'iscrizione',
				sezione: 'partecipante',
				etichetta: 'Hai già giocato di ruolo?',
				aiuto: 'Ci serve per comporre i tavoli.',
				obbligatorio: true,
				opzioni: ESPERIENZA
			}
		}
	},
	{
		id: 'nomeGenitore',
		tipo: 'testo',
		colonna: 'NomeGenitore',
		riepilogo: 'Nome del genitore',
		maxLunghezza: 80,
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Nome del genitore',
				obbligatorio: true
			},
			B: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Nome del tuo genitore',
				obbligatorio: true
			}
		}
	},
	{
		id: 'cognomeGenitore',
		tipo: 'testo',
		colonna: 'CognomeGenitore',
		riepilogo: 'Cognome del genitore',
		maxLunghezza: 80,
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Cognome del genitore',
				obbligatorio: true
			},
			B: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Cognome del tuo genitore',
				obbligatorio: true
			}
		}
	},
	{
		id: 'emailGenitore',
		tipo: 'email',
		colonna: 'EmailGenitore',
		riepilogo: 'Email del genitore',
		maxLunghezza: 120,
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Email del genitore',
				aiuto:
					"Controlla che sia scritta bene: senza la conferma dal link che arriva qui, l'iscrizione non vale.",
				obbligatorio: true
			},
			B: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Email del tuo genitore',
				aiuto: 'Deve essere la sua, non la tua: il link di conferma arriva qui.',
				obbligatorio: true
			}
		}
	},
	{
		id: 'cellGenitore',
		tipo: 'telefono',
		colonna: 'CellGenitore',
		riepilogo: 'Cellulare del genitore',
		maxLunghezza: 30,
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Cellulare del genitore',
				aiuto: "Lo usiamo solo il giorno dell'evento o per una verifica.",
				obbligatorio: true
			},
			B: {
				momento: 'iscrizione',
				sezione: 'genitore',
				etichetta: 'Cellulare del tuo genitore',
				obbligatorio: true
			}
		}
	},
	{
		id: 'nomeConfermante',
		tipo: 'testo',
		colonna: 'NomeConfermante',
		riepilogo: 'Confermata da',
		maxLunghezza: 160,
		usi: {
			B: {
				momento: 'conferma',
				sezione: 'autorizzazione',
				etichetta: 'Il tuo nome e cognome (genitore)',
				obbligatorio: true
			}
		}
	},
	{
		id: 'autorizzo',
		tipo: 'casella',
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'autorizzazioni',
				etichetta: "Autorizzo la partecipazione di mio figlio o mia figlia all'evento",
				obbligatorio: true,
				testoCasella: 'Sì, autorizzo'
			},
			B: {
				momento: 'conferma',
				sezione: 'autorizzazione',
				etichetta: 'Autorizzazione a partecipare',
				obbligatorio: true,
				testoCasella: 'Sì, autorizzo'
			}
		}
	},
	{
		id: 'fotoVideo',
		tipo: 'scelta',
		colonna: 'FotoVideo',
		riepilogo: 'Foto e video',
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'autorizzazioni',
				etichetta: "Foto e video durante l'evento",
				aiuto: AIUTO_FOTO,
				obbligatorio: true,
				opzioni: FOTO_MINORE
			},
			B: {
				momento: 'conferma',
				sezione: 'autorizzazione',
				etichetta: 'Foto e video',
				aiuto: AIUTO_FOTO,
				obbligatorio: true,
				opzioni: FOTO_MINORE
			},
			D: {
				momento: 'iscrizione',
				sezione: 'privacy',
				etichetta: "Foto e video durante l'evento",
				aiuto: AIUTO_FOTO,
				obbligatorio: true,
				opzioni: FOTO_ADULTO
			}
		}
	},
	{
		id: 'fineEvento',
		tipo: 'scelta',
		colonna: 'FineEvento',
		riepilogo: "Alla fine dell'evento",
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'autorizzazioni',
				etichetta: "Alla fine dell'evento",
				obbligatorio: true,
				opzioni: [RITIRO, DA_SOLO]
			},
			B: {
				momento: 'conferma',
				sezione: 'autorizzazione',
				etichetta: "Fine dell'evento",
				obbligatorio: true,
				opzioni: [DA_SOLO, RITIRO]
			}
		}
	},
	{
		id: 'delegato',
		tipo: 'testo',
		colonna: 'Delegato',
		riepilogo: 'Persona delegata al ritiro',
		maxLunghezza: 160,
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'autorizzazioni',
				etichetta: 'Persona delegata al ritiro',
				aiuto: 'Nome e cognome. Lascia vuoto se lo ritiri tu.',
				obbligatorio: false
			},
			B: {
				momento: 'conferma',
				sezione: 'autorizzazione',
				etichetta: 'Persona delegata',
				aiuto: 'Nome e cognome. Lascia vuoto se lo ritiri tu.',
				obbligatorio: false
			}
		}
	},
	{
		id: 'privacy',
		tipo: 'casella',
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'autorizzazioni',
				etichetta: 'Informativa privacy',
				aiuto: AIUTO_PRIVACY,
				linkPrivacy: true,
				obbligatorio: true,
				testoCasella:
					"Ho letto l'informativa e acconsento al trattamento dei dati per gestire l'iscrizione"
			},
			B: {
				momento: 'iscrizione',
				sezione: 'privacy',
				etichetta: 'La tua privacy',
				aiuto: AIUTO_PRIVACY,
				linkPrivacy: true,
				obbligatorio: true,
				testoCasella:
					"Ho letto l'informativa e acconsento al trattamento dei miei dati per l'iscrizione"
			},
			D: {
				momento: 'iscrizione',
				sezione: 'privacy',
				etichetta: 'Informativa privacy',
				aiuto: AIUTO_PRIVACY,
				linkPrivacy: true,
				obbligatorio: true,
				testoCasella:
					"Ho letto l'informativa e acconsento al trattamento dei miei dati per gestire l'iscrizione"
			}
		}
	},
	{
		id: 'privacyGenitore',
		tipo: 'casella',
		usi: {
			B: {
				momento: 'conferma',
				sezione: 'autorizzazione',
				etichetta: 'Privacy',
				aiuto: AIUTO_PRIVACY,
				linkPrivacy: true,
				obbligatorio: true,
				testoCasella: "Ho letto l'informativa e acconsento al trattamento dei dati"
			}
		}
	},
	{
		id: 'impegno',
		tipo: 'casella',
		usi: {
			B: {
				momento: 'iscrizione',
				sezione: 'privacy',
				etichetta: 'Un impegno',
				obbligatorio: true,
				testoCasella: "I dati del genitore sono veri e lo avviso io dell'email in arrivo"
			}
		}
	},
	{
		id: 'dichiarazione',
		tipo: 'casella',
		usi: {
			A: {
				momento: 'iscrizione',
				sezione: 'autorizzazioni',
				etichetta: 'Dichiarazione',
				obbligatorio: true,
				testoCasella: DICHIARAZIONE
			},
			B: {
				momento: 'conferma',
				sezione: 'autorizzazione',
				etichetta: 'Dichiarazione del genitore',
				obbligatorio: true,
				testoCasella: DICHIARAZIONE
			}
		}
	},
	{
		id: 'conferma',
		tipo: 'casella',
		usi: {
			A: {
				momento: 'conferma',
				sezione: 'conferma',
				etichetta: 'Conferma',
				obbligatorio: true,
				testoCasella: "Confermo di aver fatto io l'iscrizione e che questo indirizzo email è mio"
			},
			D: {
				momento: 'conferma',
				sezione: 'conferma',
				etichetta: 'Conferma',
				obbligatorio: true,
				testoCasella: 'Confermo di essermi iscritto io e che questo indirizzo email è mio'
			}
		}
	}
];

// --- Funzioni di lettura del file (usate dalle pagine e dal server) ---------------------------

/** Un campo così come compare in un percorso e momento: dati del campo + uso. */
export type CampoInUso = Omit<Campo, 'usi'> & UsoCampo;

/** Una sezione con i suoi campi, nell'ordine di CAMPI. */
export interface SezioneConCampi extends Sezione {
	campi: CampoInUso[];
}

/** I campi di un percorso in un momento, divisi per sezione. */
export function sezioniDi(percorso: Percorso, momento: Momento): SezioneConCampi[] {
	return SEZIONI[percorso][momento].map((sezione) => ({
		...sezione,
		campi: campiDi(percorso, momento).filter((campo) => campo.sezione === sezione.id)
	}));
}

/** I campi di un percorso in un momento, nell'ordine di CAMPI. */
export function campiDi(percorso: Percorso, momento: Momento): CampoInUso[] {
	const risultato: CampoInUso[] = [];
	for (const { usi, ...campo } of CAMPI) {
		const uso = usi[percorso];
		if (uso && uso.momento === momento) risultato.push({ ...campo, ...uso });
	}
	return risultato;
}

export interface VoceRiepilogo {
	etichetta: string;
	valore: string;
}

/**
 * Riepilogo di un'iscrizione: per i campi salvati del percorso, nei momenti indicati,
 * etichetta neutra e valore letto dalle colonne (le voci vuote si saltano).
 */
export function riepilogoDi(
	percorso: Percorso,
	momenti: readonly Momento[],
	colonne: Record<string, unknown>
): VoceRiepilogo[] {
	const voci: VoceRiepilogo[] = [];
	for (const momento of momenti) {
		for (const campo of campiDi(percorso, momento)) {
			if (!campo.colonna) continue;
			const valore = colonne[campo.colonna];
			if (typeof valore !== 'string' || !valore.trim()) continue;
			voci.push({ etichetta: campo.riepilogo ?? campo.etichetta, valore: valore.trim() });
		}
	}
	return voci;
}

export interface VoceScheda extends VoceRiepilogo {
	/** Colonna SharePoint da cui viene il valore. */
	colonna: string;
	/** Per mostrare email e telefoni come link nel registro. */
	tipo: TipoCampo;
}

/**
 * Scheda completa di un'iscrizione per il registro degli organizzatori: tutti i campi salvati
 * del percorso (modulo e conferma), con etichetta neutra, valore e tipo. Le voci vuote si saltano.
 */
export function schedaDi(percorso: Percorso, colonne: Record<string, unknown>): VoceScheda[] {
	const voci: VoceScheda[] = [];
	for (const momento of ['iscrizione', 'conferma'] as const) {
		for (const campo of campiDi(percorso, momento)) {
			if (!campo.colonna) continue;
			const valore = colonne[campo.colonna];
			if (typeof valore !== 'string' || !valore.trim()) continue;
			voci.push({
				etichetta: campo.riepilogo ?? campo.etichetta,
				valore: valore.trim(),
				colonna: campo.colonna,
				tipo: campo.tipo
			});
		}
	}
	return voci;
}
