FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 BILL_RADAR_DATA_DIR=/app/data
RUN apt-get update && apt-get install -y --no-install-recommends \
    poppler-utils poppler-data tesseract-ocr tesseract-ocr-chi-tra && rm -rf /var/lib/apt/lists/*

COPY --chown=node:node package.json package-lock.json ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi \
    && npm ci --omit=dev && mkdir -m 700 /app/data && chown node:node /app/data
COPY --chown=node:node *.js sources.example.json samples.example.json ./
COPY --chown=node:node public ./public

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>{if(!r.ok) process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
