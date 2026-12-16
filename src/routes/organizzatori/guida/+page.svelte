<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<!--
	Guida breve per gli organizzatori (F3.5, § 7). È la stessa del documento per il gruppo, più
	l'installazione sul telefono: se cambia una, va cambiata anche l'altra.
-->

<svelte:head>
	<title>Guida – Amici del Beholder</title>
</svelte:head>

<p class="indietro"><a href={resolve('/organizzatori')}>← Eventi</a></p>
<h1>Guida</h1>

<div class="foglio">
	<h2>Creare e aprire un evento</h2>
	<ol>
		<li>
			In <strong>Eventi</strong> premi <strong>Nuovo evento</strong> e compila nome, date, luogo, posti,
			età, adulti ammessi o no, apertura e chiusura delle iscrizioni. "Cosa portare" e il telefono del
			referente finiscono nell'email che le famiglie ricevono dopo la conferma.
		</li>
		<li>
			L'evento nasce in <strong>Bozza</strong> e nessuno lo vede. Quando è pronto, nella sua pagina
			premi <strong>Apri le iscrizioni</strong>.
		</li>
		<li>
			Dopo l'ora di chiusura il modulo non accetta più iscrizioni; puoi chiuderle prima con
			<strong>Chiudi le iscrizioni</strong>. Finito l'evento, premi
			<strong>Segna come concluso</strong>.
		</li>
		<li>Dopo la prima iscrizione l'indirizzo della pagina non si cambia più.</li>
	</ol>
	<p>
		Nella pagina dell'evento c'è il <strong>QR code</strong> per il volantino: porta dritto al modulo
		e funziona quando l'evento è aperto.
	</p>
</div>

<div class="foglio">
	<h2>Come funziona per chi si iscrive</h2>
	<ul>
		<li>
			Dopo il modulo arriva un'email da info@amicidelbeholder.it con un link: l'iscrizione vale solo
			dopo il clic. Dopo 3 giorni parte un promemoria, dopo 7 l'iscrizione scade.
		</li>
		<li>
			Sotto i 14 anni iscrive il genitore; dai 14 ai 17 si iscrive il ragazzo e il genitore
			autorizza dal link; gli adulti si iscrivono da soli, se l'evento li ammette.
		</li>
		<li>
			I posti vanno in ordine di conferma. A posti esauriti si entra in lista d'attesa: se aumenti i
			posti o se ne libera uno, il primo in lista entra da solo e riceve un'email.
		</li>
		<li>
			Dopo il clic l'indirizzo nella barra del browser diventa iscrizioni.mora-deneb.ts.net: è
			normale. Se l'email non arriva, va cercata in spam e promozioni.
		</li>
	</ul>
</div>

<div class="foglio">
	<h2>Gestire le iscrizioni</h2>
	<p>
		Nella pagina dell'evento premi <strong>Apri il registro</strong>: ci sono le iscrizioni con i
		posti occupati e la lista d'attesa, i filtri per stato e la ricerca. Tocca un nome per vedere
		tutti i dati e scrivere note.
	</p>
	<ul>
		<li>
			<strong>Annullare</strong>: scrivi il tuo nome e premi il pulsante. La famiglia riceve
			un'email che dice da chi è stata annullata; se c'era un posto, il primo in lista d'attesa
			entra da solo.
		</li>
		<li>
			<strong>Segna da verificare</strong> quando hai un dubbio: chi apre il link legge che lo
			contatterete voi; se era confermata, il posto resta suo. Con
			<strong>Verifica fatta</strong> torna com'era.
		</li>
	</ul>
	<p>
		Non modificare le iscrizioni in SharePoint. I dati si cancellano da soli 30 giorni dopo
		l'evento; prima può farlo solo l'amministratore.
	</p>
</div>

<div class="foglio">
	<h2>I tavoli</h2>
	<p>
		Nella pagina dell'evento premi <strong>Tavoli</strong>. Crea i tavoli con nome, master, posti e
		fascia d'età, poi premi <strong>Assegna per età chi non ha un tavolo</strong>: l'app mette
		ognuno al primo tavolo della sua età con posti liberi, partendo dal più giovane. Chi è già
		seduto resta dov'è.
	</p>
	<p>
		Per correggere a mano scegli il tavolo accanto al nome e premi <strong>Sposta</strong>; su un
		tavolo pieno non si può spostare nessuno. Un tavolo senza fascia d'età accoglie chi non trova
		posto altrove. <strong>Liste per tavolo</strong> prepara le liste da stampare, una per pagina, senza
		numeri di telefono. Il tavolo si comunica solo all'ingresso.
	</p>
</div>

<div class="foglio">
	<h2>Il giorno dell'evento</h2>
	<p>
		Nella pagina dell'evento premi <strong>Presenze</strong>: c'è chi ha il posto, in ordine di
		cognome, con età, uscita a fine evento, cellulare e consenso su foto e video ("no" in rosso).
		All'ingresso tocca <strong>Segna presente</strong>; un altro tocco toglie la presenza.
	</p>
</div>

<div class="foglio">
	<h2>L'app sul telefono</h2>
	<p>Si può aggiungere alla schermata Home, così si apre come un'app sulla pagina degli eventi.</p>
	<ul>
		<li>
			<strong>Android, Chrome</strong>: apri questa pagina, tocca il menu con i tre puntini e scegli
			<strong>Installa app</strong>
			o <strong>Aggiungi a schermata Home</strong>.
		</li>
		<li>
			<strong>iPhone, Safari</strong>: tocca il pulsante Condividi e scegli
			<strong>Aggiungi alla schermata Home</strong>.
		</li>
	</ul>
	<p class="tenue">
		L'app non salva le iscrizioni sul telefono: serve la connessione. Per accessi, problemi o
		modifiche al modulo e alle email scrivi a Manuel.
	</p>
</div>

<style>
	ol,
	ul {
		margin: 0 0 1rem;
		padding-left: 1.25rem;
	}

	li + li {
		margin-top: 0.5rem;
	}
</style>
