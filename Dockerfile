# Зависимости без собранного кода, поэтому ставятся один раз и подходят для amd64 и arm64
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=deps /app/node_modules ./node_modules
COPY package.json server.js ./
COPY game ./game
USER 1000
EXPOSE 8080
CMD ["node", "--max-old-space-size=48", "server.js"]
