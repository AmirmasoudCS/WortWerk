# Stage 1: build the React app.
FROM node:22-alpine AS frontend
WORKDIR /app/web/frontend
COPY web/frontend/package.json web/frontend/package-lock.json ./
RUN npm ci
COPY web/frontend/ ./
RUN npm run build

# Stage 2: the API, which also serves the built app.
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 \
    WORTWERK_ENV=production
WORKDIR /app

COPY web/requirements.txt web/requirements.txt
RUN pip install --no-cache-dir -r web/requirements.txt

COPY config config
COPY src src
COPY web/api web/api
COPY --from=frontend /app/web/frontend/dist web/frontend/dist

RUN useradd --create-home wortwerk
USER wortwerk

# Render sets PORT; the proxy headers give the real client address.
CMD ["sh", "-c", "uvicorn web.api.main:app --host 0.0.0.0 --port ${PORT:-10000} --proxy-headers --forwarded-allow-ips='*'"]
