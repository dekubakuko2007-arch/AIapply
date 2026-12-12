FROM node:22-bookworm

ENV NODE_ENV=production
ENV AIAPPLY_PUBLIC_WORKER=true
ENV BROWSER_HEADLESS=true
ENV AIAPPLY_BROWSER_DIR=/data/browser
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund \
    && npx playwright install --with-deps chromium

COPY server.mjs orchestrator.mjs ./
RUN mkdir -p /data/browser

EXPOSE 8787
CMD ["node", "server.mjs"]
