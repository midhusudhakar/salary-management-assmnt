FROM node:22-bookworm-slim AS node

# ---- One image with both PostgreSQL and Node.js ----
FROM postgres:17-bookworm AS base
COPY --from=node /usr/local /usr/local
ENV PGDATA=/data/postgres PGHOST=127.0.0.1 PGUSER=salary PGDATABASE=postgres
WORKDIR /app

# ---- Development: runs the source code directly and reloads it ----
FROM base AS dev
# Use your own user id, so files that the container writes in apps/ belong to you.
ARG USER_ID=1000
RUN usermod --non-unique --uid "$USER_ID" postgres && install -d -o postgres /data && chown postgres /app
USER postgres
COPY --chown=postgres package.json package-lock.json ./
COPY --chown=postgres apps/api/package.json apps/api/
COPY --chown=postgres apps/web/package.json apps/web/
RUN npm ci
COPY --chown=postgres apps apps
COPY docker docker
VOLUME /data
EXPOSE 3000 4000
HEALTHCHECK --interval=5s --start-period=60s --start-interval=1s \
  CMD node -e "fetch('http://127.0.0.1:4000/readyz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
ENTRYPOINT ["docker/entrypoint.sh"]
