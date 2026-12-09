// Vedi https://svelte.dev/docs/kit/types#app.d.ts

declare global {
	namespace App {
		interface Locals {
			/**
			 * Organizzatore collegato (ruolo letto dal token Microsoft), oppure null.
			 * Impostato in hooks.server.ts dalla fase F1.3.
			 */
			organizzatore: {
				nome: string;
				email: string;
				ruolo: 'Amministratore' | 'Organizzatore';
			} | null;
		}
		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
