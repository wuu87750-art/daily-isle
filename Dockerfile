FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY index.html styles.css script.js server.js data.json ./
COPY assets ./assets
COPY scripts ./scripts

RUN mkdir -p uploads

ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
