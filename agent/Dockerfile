FROM mcr.microsoft.com/playwright:v1.50.1-noble

ENV NODE_ENV=production
ENV AIAPPLY_PUBLIC_WORKER=true
ENV BROWSER_HEADLESS=true
ENV AIAPPLY_BROWSER_DIR=/data/browser
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY server.mjs orchestrator.mjs ./
RUN mkdir -p /data/browser

EXPOSE 8787
CMD ["node", "server.mjs"]
