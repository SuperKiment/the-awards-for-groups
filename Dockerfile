# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS build
WORKDIR /app
# Outils de compilation pour better-sqlite3 (au cas où aucun binaire précompilé ne convient)
RUN apt-get update \
	&& apt-get install -y --no-install-recommends python3 make g++ \
	&& rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
	DATABASE_PATH=/data/awards.db \
	UPLOADS_DIR=/data/uploads \
	PORT=3000
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/migrations ./migrations
# CLI create-admin : tourne avec node seul, donc copie le script et les deux modules JS qu'il importe
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/src/lib/server/migrate.js /app/src/lib/server/password.js ./src/lib/server/
RUN mkdir /data && chown node:node /data
VOLUME /data
USER node
EXPOSE 3000
CMD ["node", "build"]
