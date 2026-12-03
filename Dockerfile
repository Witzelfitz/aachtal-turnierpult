FROM node:24-slim AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y python3 build-essential sqlite3 && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY . .

FROM node:24-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends sqlite3 curl && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app /app

EXPOSE 3000
ENV PORT=3000
ENV DATA_DIR=/app/data

CMD ["npm", "start"]
