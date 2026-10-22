# Imagen de la API de KODELO (Node.js 24 LTS sobre Alpine Linux)
FROM node:24-alpine

WORKDIR /app

# Primero las dependencias (se cachean si package.json no cambia)
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

# Después el código
COPY src ./src

# No ejecutar como root
USER node

EXPOSE 3000
CMD ["node", "src/index.js"]
