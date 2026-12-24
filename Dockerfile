ARG NODE_IMAGE=docker.m.daocloud.io/library/node:22-alpine
ARG NGINX_IMAGE=docker.m.daocloud.io/library/nginx:alpine

# Build stage
FROM ${NODE_IMAGE} AS builder

WORKDIR /app

ARG NPM_REGISTRY=https://registry.npmmirror.com
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL}

COPY package*.json ./
RUN npm config set registry "${NPM_REGISTRY}" \
  && npm config set fund false \
  && npm config set audit false \
  && npm ci --prefer-offline --no-audit --no-fund \
  && npm cache clean --force

COPY . .
# A /blog file or directory would shadow the client route in Nginx.
RUN npm run build && test ! -e dist/blog


# Production stage
FROM ${NGINX_IMAGE} AS runner

RUN apk add --no-cache curl

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost/health || exit 1

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
