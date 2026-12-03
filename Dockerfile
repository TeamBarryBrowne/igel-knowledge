# Self-contained static site: the built site/ is baked in, nothing is fetched at runtime.
FROM nginxinc/nginx-unprivileged:1.31-alpine

ARG REVISION=unknown
ARG CREATED=unknown
ARG VERSION=dev

LABEL org.opencontainers.image.title="IGEL Releases" \
      org.opencontainers.image.description="What's new in IGEL OS 12 and IGEL UMS 12: feature slideshows, release timeline, JSON API and RSS/JSON feeds, served as a static site." \
      org.opencontainers.image.source="https://github.com/erikgraa/igel-releases" \
      org.opencontainers.image.url="https://igel.graa.dev/" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.revision="${REVISION}" \
      org.opencontainers.image.created="${CREATED}" \
      org.opencontainers.image.version="${VERSION}"

COPY container/nginx.conf /etc/nginx/conf.d/default.conf
COPY site/ /usr/share/nginx/html/

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
