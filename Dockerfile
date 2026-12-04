FROM node:22-slim AS builder
WORKDIR /app

COPY server/package*.json ./server/
COPY client/package*.json ./client/

RUN npm --prefix server ci --include=dev --no-audit --no-fund \
 && npm --prefix client ci --include=dev --no-audit --no-fund

COPY server ./server
COPY client ./client

RUN npm --prefix server run build \
 && npm --prefix client run build

FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev --no-audit --no-fund \
 && npm cache clean --force

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /app/server/data

EXPOSE 3001

CMD ["node", "server/dist/index.js"]
