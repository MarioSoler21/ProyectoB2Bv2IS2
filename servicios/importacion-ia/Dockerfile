# Imagen del microservicio: se construye y despliega aparte de la app.
#   docker build -t pedidly-importacion-ia servicios/importacion-ia
#   docker run -p 4010:4010 --env-file servicios/importacion-ia/.env pedidly-importacion-ia
FROM node:22-alpine
WORKDIR /app
# Archivos nombrados uno por uno (sin glob) y versiones fijadas por el lock.
# --ignore-scripts: sharp y @napi-rs/canvas traen binarios precompilados.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY src ./src
ENV PORT=4010
EXPOSE 4010
USER node
CMD ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "src/main.ts"]
