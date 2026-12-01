FROM node:22-slim

WORKDIR /app

COPY package.json ./
COPY index.html styles.css server.js ./
COPY js ./js
COPY audio ./audio

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.js"]
