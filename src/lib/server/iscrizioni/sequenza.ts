/**
 * Operazioni in fila per chiave (§ 6.2, punto 2): il conteggio dei posti e l'assegnazione di
 * "Confermata" o "Lista d'attesa" per un evento avvengono una alla volta, così due conferme
 * nello stesso istante non superano i posti. L'app gira in un solo processo, quindi basta una
 * fila in memoria.
 */
const file = new Map<string, Promise<unknown>>();

export function inSequenza<T>(chiave: string, operazione: () => Promise<T>): Promise<T> {
	const precedente = file.get(chiave) ?? Promise.resolve();
	// L'operazione parte quando la precedente è finita, bene o male
	const risultato = precedente.then(operazione, operazione);
	const coda = risultato.catch(() => undefined);
	file.set(chiave, coda);
	void coda.then(() => {
		if (file.get(chiave) === coda) file.delete(chiave);
	});
	return risultato;
}
