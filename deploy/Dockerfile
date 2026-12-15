# Pin the reviewed base image by digest for reproducible builds:
#   docker build --build-arg NODE_IMAGE=node:26-trixie-slim@sha256:<reviewed digest> ...
# (find it with: docker buildx imagetools inspect node:26-trixie-slim). The tag alone is a default.
ARG NODE_IMAGE=node:26-trixie-slim
FROM ${NODE_IMAGE}
ENV NODE_ENV=production
# Enforce the security patch floor, independently of the floating Docker tag.
RUN node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<26 || v[0]===26&&v[1]<14) process.exit(1)"
WORKDIR /app
COPY server/package.json server/package-lock.json /app/server/
WORKDIR /app/server
# Exactly the pinned versions in package-lock.json, no install scripts (as the native install).
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
WORKDIR /app
COPY server/ /app/server/
COPY client/ /app/client/
# Privacy Pass: compile the vendored, pinned library (same lockfiles, no install scripts).
RUN cd /app/server/privacy-pass-lab && sh prepare-local.sh --fetch && npm cache clean --force
# Application files stay owned by root (read-only to the service); only /data is the service's.
RUN mkdir /data && chown node:node /data && chmod 0700 /data
# The storage lock needs flock (util-linux, essential in Debian): fail the build rather than run unguarded.
RUN command -v flock >/dev/null
USER node
EXPOSE 8080
WORKDIR /app/server
CMD ["node", "server.js"]
