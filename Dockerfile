FROM node:24-alpine AS builder
WORKDIR /app
ARG VITE_AITINO_SUPABASE_URL
ARG VITE_AITINO_SUPABASE_ANON_KEY
ENV VITE_AITINO_SUPABASE_URL=$VITE_AITINO_SUPABASE_URL
ENV VITE_AITINO_SUPABASE_ANON_KEY=$VITE_AITINO_SUPABASE_ANON_KEY
COPY package*.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p .data && chown node:node .data
COPY --from=builder /app/dist ./dist
COPY server ./server
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3001/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]
