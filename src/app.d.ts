// Vedi https://svelte.dev/docs/kit/types#app.d.ts
import type { Organizzatore } from '#lib/server/accesso/sessione.ts';

declare global {
	namespace App {
		interface Locals {
			/**
			 * Organizzatore collegato (nome, email e ruolo letti dal token Microsoft e tenuti nel
			 * cookie di sessione firmato), oppure null. Impostato in hooks.server.ts.
			 */
			organizzatore: Organizzatore | null;
		}
		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
