FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# The in-game "Update ready" button only trusts a build that carries an identity.
# Any builder may pass the git tree hash; without one the source stamps itself.
ARG LOADOUT_BUILD_ID=
RUN id="${LOADOUT_BUILD_ID:-$(find . -path ./node_modules -prune -o -type f -print0 | sort -z | xargs -0 sha1sum | sha1sum | cut -c1-40)}"; \
  LOADOUT_BUILD_ID="$id" npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine@sha256:0c79d56aee561a1d81c63f00eee5fb5fe29279560cdc55e91425133104c7fbe6
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=8s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
