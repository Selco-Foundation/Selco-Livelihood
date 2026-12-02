FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install production dependencies only (cached unless package files change)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY audio ./audio

# audio_cache is written at runtime by the TTS/Sarvam services
RUN mkdir -p /app/audio_cache && chown -R node:node /app/audio_cache

USER node

ENV PORT=3000
EXPOSE 3000

CMD ["node", "src/index.js"]
