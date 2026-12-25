FROM node:22-bookworm-slim AS node
FROM redis:7.4-bookworm AS redis

# One image for development and production, with PostgreSQL, Redis and Node.js.
# APP_ENV chooses the mode when the container starts.
FROM postgres:17-bookworm
COPY --from=node /usr/local /usr/local
COPY --from=redis /usr/local/bin/redis-server /usr/local/bin/redis-cli /usr/local/bin/
ENV PGDATA=/data/postgres PGHOST=127.0.0.1 PGUSER=salary PGDATABASE=postgres
WORKDIR /app

# Use your own user id, so files that the container writes in apps/ belong to you.
ARG USER_ID=1000
RUN usermod --non-unique --uid "$USER_ID" postgres && install -d -o postgres /data && chown postgres /app
USER postgres

COPY --chown=postgres package.json package-lock.json ./
COPY --chown=postgres apps/api/package.json apps/api/
COPY --chown=postgres apps/web/package.json apps/web/
RUN npm ci && npm cache clean --force

# Compile the code for production. In development, your own apps/ folder takes the place of this one.
COPY --chown=postgres apps apps
RUN npm run build -w api && npm run build -w web \
  && cp -r apps/web/.next/static apps/web/.next/standalone/apps/web/.next/ \
  && rm -rf apps/web/.next/cache

COPY docker docker
# The safe choice when nobody sets a mode.
ENV APP_ENV=production
VOLUME /data
EXPOSE 3000 4000
HEALTHCHECK --interval=10s --start-period=60s --start-interval=1s CMD ["node", "docker/healthcheck.mjs"]
ENTRYPOINT ["docker/entrypoint.sh"]
