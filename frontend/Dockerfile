# Multi-stage production build for SlotSync Create React App Frontend
FROM node:20-alpine AS builder
WORKDIR /app

ARG REACT_APP_API_BASE_URL=/api
ENV REACT_APP_API_BASE_URL=$REACT_APP_API_BASE_URL
ENV REACT_APP_ENVIRONMENT=production
ENV GENERATE_SOURCEMAP=false

COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund --legacy-peer-deps

COPY public ./public
COPY src ./src
COPY tailwind.config.js postcss.config.js ./
RUN npm run build

FROM nginx:1.27-alpine
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY nginx.conf.template /etc/nginx/slotsync.conf.template
COPY 15-slotsync-proxy.sh /docker-entrypoint.d/15-slotsync-proxy.sh
RUN chmod +x /docker-entrypoint.d/15-slotsync-proxy.sh
COPY --from=builder /app/build /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/healthz || exit 1
