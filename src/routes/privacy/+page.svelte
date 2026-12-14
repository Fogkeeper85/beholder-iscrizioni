<!--
	Informativa privacy completa (F2.8): la bozza di ottobre 2026 (modulo Forms) aggiornata per
	gli adulti, per l'hosting dell'app (NAS, Tailscale, GitHub Pages, Microsoft 365) e per i
	tavoli. Da far rileggere a chi segue la privacy prima di aprire le iscrizioni: non è un
	parere legale (§ 9 delle istruzioni). La versione breve è in src/lib/modulo/privacy.ts.
-->
<script lang="ts">
	import { INFORMATIVA_BREVE } from '#lib/modulo/privacy.ts';
</script>

<svelte:head>
	<title>Informativa sulla privacy – Amici del Beholder</title>
</svelte:head>

<h1>Informativa sulla privacy</h1>

<div class="foglio">
	<h2>In breve</h2>
	<p>{INFORMATIVA_BREVE}</p>
</div>

<div class="foglio testo">
	<h2>Informativa completa</h2>
	<p class="tenue">
		Informativa sul trattamento dei dati personali raccolti con le iscrizioni agli eventi (art. 13
		del Regolamento UE 2016/679).
	</p>

	<h3>Titolare del trattamento</h3>
	<p>
		Il titolare è Manuel Rosamilia, per il gruppo informale "Amici del Beholder" di Cremona.
		Contatto: info@amicidelbeholder.it.
	</p>

	<h3>Quali dati raccogliamo</h3>
	<ul>
		<li>
			Per i partecipanti minorenni: nome, cognome e data di nascita del partecipante; nome, cognome,
			indirizzo email e numero di cellulare di un genitore o di chi esercita la responsabilità
			genitoriale; l'email del partecipante, solo se dai 14 anni in su decide di lasciarla; le
			scelte del genitore su foto e video e su come il partecipante torna a casa, con il nome
			dell'eventuale persona delegata al ritiro.
		</li>
		<li>
			Per i partecipanti adulti: nome, cognome, data di nascita, indirizzo email, numero di
			cellulare e la scelta su foto e video.
		</li>
		<li>
			Per tutti: se il partecipante ha già giocato di ruolo, il tavolo a cui gioca, la presenza il
			giorno dell'evento, data e ora di iscrizione, conferma ed email inviate.
		</li>
	</ul>

	<h3>Perché li usiamo e su quale base</h3>
	<p>
		Per gestire l'iscrizione e l'evento: contare i posti e la lista d'attesa, mandare le email di
		conferma e i promemoria, dividere i partecipanti ai tavoli in base all'età, contattare un
		genitore o il partecipante adulto se serve.
	</p>
	<p>
		La base giuridica è il consenso. Per i partecipanti sotto i 14 anni lo dà il genitore. Per i
		partecipanti dai 14 ai 17 anni il consenso al trattamento dei dati per l'iscrizione online lo dà
		il ragazzo o la ragazza (art. 2-quinquies del Codice privacy) e l'autorizzazione a partecipare
		la dà il genitore. I partecipanti adulti danno il proprio consenso.
	</p>
	<p>
		Foto e video: solo con un consenso separato e facoltativo, del genitore per i minorenni e
		dell'interessato per gli adulti, che si può revocare in qualsiasi momento; il no non ha alcuna
		conseguenza sulla partecipazione. Le immagini per cui c'è il consenso possono essere pubblicate
		sui canali del gruppo (sito, social) o conservate nel nostro archivio interno, secondo quanto
		scelto.
	</p>

	<h3>Chi li vede e dove stanno</h3>
	<p>
		Solo le persone del gruppo che organizzano l'evento, ciascuna con il proprio account. I dati
		sono conservati sui servizi Microsoft 365 del gruppo (elenchi SharePoint e casella di posta
		info@amicidelbeholder.it): Microsoft li tratta per nostro conto come responsabile del
		trattamento, secondo le proprie condizioni contrattuali.
	</p>
	<p>
		Il sito delle iscrizioni gira su un computer (NAS) del titolare, che non conserva i dati: li
		passa direttamente a Microsoft 365. Il collegamento tra il tuo dispositivo e quel computer passa
		per il servizio Tailscale in forma cifrata, quindi Tailscale non può leggerne il contenuto.
		L'indirizzo iscrizioni.amicidelbeholder.it è una pagina ospitata da GitHub Pages che rimanda al
		sito delle iscrizioni. Come per qualsiasi sito internet, Tailscale e GitHub vedono l'indirizzo
		IP del tuo dispositivo.
	</p>
	<p>
		Non comunichiamo i dati ad altri soggetti e non li diffondiamo, salvo le immagini pubblicate con
		il consenso.
	</p>

	<h3>Cookie e indirizzo IP</h3>
	<p>
		Le pagine di iscrizione non usano cookie né strumenti di statistica o di tracciamento. Un cookie
		tecnico serve solo agli organizzatori per entrare nell'area riservata. Per proteggere il modulo
		da abusi, il sito tiene in memoria per al massimo un'ora l'indirizzo IP di chi invia molte
		iscrizioni o apre molti link sbagliati, senza salvarlo da nessuna parte.
	</p>

	<h3>Per quanto tempo</h3>
	<p>
		Fino a 30 giorni dopo la fine dell'evento: a quel punto il sito cancella in automatico le
		iscrizioni e le email inviate per l'evento. Le iscrizioni non confermate scadono dopo 7 giorni e
		vengono cancellate insieme alle altre. Prima di cancellare un'iscrizione il sito ne svuota tutti
		i dati personali: nel cestino di SharePoint resta solo una riga vuota con il codice
		dell'iscrizione. Le immagini pubblicate restano online finché il consenso non viene revocato;
		quelle in archivio vengono cancellate entro un anno.
	</p>

	<h3>I tuoi diritti</h3>
	<p>
		Puoi chiedere in qualsiasi momento di accedere ai dati, correggerli, cancellarli, limitarne
		l'uso o revocare il consenso (la revoca non tocca quanto fatto prima), scrivendo a
		info@amicidelbeholder.it. Se ritieni che i dati siano trattati in modo scorretto puoi rivolgerti
		al Garante per la protezione dei dati personali (www.garanteprivacy.it).
	</p>

	<h3>Per i ragazzi</h3>
	<p>
		Questa informativa è scritta perché la capisca anche chi ha 14 anni. Se sei un ragazzo o una
		ragazza e vuoi sapere cosa abbiamo di tuo, o vuoi farlo cancellare, scrivi a
		info@amicidelbeholder.it: ti rispondiamo noi, direttamente.
	</p>

	<h3>Se non dai i dati</h3>
	<p>
		Senza nome, data di nascita e un contatto (di un genitore per i minorenni, il proprio per gli
		adulti) non possiamo accettare l'iscrizione. Il consenso a foto e video e l'email del
		partecipante minorenne sono facoltativi.
	</p>

	<p class="tenue">Ultimo aggiornamento: 9 dicembre 2026.</p>
</div>

<style>
	.testo h3 {
		font-size: 1.0625rem;
		margin-top: 1.25rem;
	}

	.testo ul {
		padding-left: 1.25rem;
		margin: 0 0 1rem;
	}

	.testo li + li {
		margin-top: 0.5rem;
	}
</style>
