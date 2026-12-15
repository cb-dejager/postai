# syntax=docker/dockerfile:1

FROM node:24.23.0-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
WORKDIR /app
COPY . .
RUN mkdir -p public
# Build-time-only placeholder; Next imports DB modules while collecting route metadata.
# Runtime DATABASE_URL is injected separately by Compose/Dokploy.
ENV DATABASE_URL=postgresql://postai@127.0.0.1:5432/postai
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL} \
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY} \
    NEXT_TELEMETRY_DISABLED=1
RUN test -n "$NEXT_PUBLIC_APP_URL" && npm run build

# Separate target for an explicitly invoked, one-shot Drizzle migration job.
# It is not part of the web startup path.
FROM deps AS migrate
WORKDIR /app
COPY . .
ENV NODE_ENV=production
CMD ["npm", "run", "db:migrate"]

FROM node:24.23.0-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/scripts/ocr-runtime-smoke.mjs /tmp/postai-ocr-runtime-smoke.mjs
# Ensure the standalone runtime includes the CPU-compatible PDF renderer.
RUN node --input-type=module -e 'const { createCanvas } = await import("@napi-rs/canvas"); const canvas = createCanvas(1, 1); if (canvas.width !== 1) process.exit(1); await import("pdfjs-dist/legacy/build/pdf.mjs");'
USER nextjs
# Exercise OCR from the final standalone image as the non-root runtime user.
RUN node /tmp/postai-ocr-runtime-smoke.mjs && rm /tmp/postai-ocr-runtime-smoke.mjs
EXPOSE 3000
CMD ["node", "server.js"]
