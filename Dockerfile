FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV HOST=0.0.0.0
EXPOSE 4173
COPY --from=build /app/dist ./dist
COPY server ./server
COPY src/data.ts ./src/data.ts
USER node
CMD ["node", "server/index.ts"]
