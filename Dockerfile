# syntax=docker/dockerfile:1
#
# Immagine dell'app per il NAS (linux/arm64), compilata da GitHub Actions.
#
# La compilazione gira sulla piattaforma di chi compila ($BUILDPLATFORM, di solito amd64):
# l'app è solo JavaScript, senza moduli nativi, quindi le dipendenze di produzione valgono per
# qualunque processore e l'immagine finale ha solo istruzioni COPY. Nessuna emulazione.

# Versione di Node scritta per intero in entrambe le righe FROM (non con un ARG): così Dependabot
# la riconosce e propone gli aggiornamenti. Le due righe devono restare uguali.
FROM --platform=$BUILDPLATFORM node:26.14.0-trixie-slim AS compilazione
WORKDIR /src
COPY . .
RUN npm ci --ignore-scripts --no-audit --no-fund \
	&& npm run build \
	&& rm -rf node_modules \
	&& npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:26.14.0-trixie-slim
# Versione mostrata nella pagina Stato (es. sha-1888425); la passa il workflow di GitHub
ARG VERSIONE_APP=sviluppo
LABEL org.opencontainers.image.source="https://github.com/Fogkeeper85/beholder-iscrizioni" \
	org.opencontainers.image.description="Iscrizioni agli eventi degli Amici del Beholder."

ENV NODE_ENV=production \
	PORT=3000 \
	VERSIONE_APP=${VERSIONE_APP}

WORKDIR /app
COPY --from=compilazione /src/package.json ./package.json
COPY --from=compilazione /src/node_modules ./node_modules
COPY --from=compilazione /src/build ./build

# Nessun dato sul disco: l'app gira con l'utente "node" dell'immagine, mai come root.
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
	CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "build/index.js"]
