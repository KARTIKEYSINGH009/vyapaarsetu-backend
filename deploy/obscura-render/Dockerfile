# Render Free runs linux/amd64. Pin Obscura and verify the upstream checksum.
FROM ubuntu:24.04 AS download
ARG OBSCURA_VERSION=v0.3.0
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl tar \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /tmp/obscura
RUN base="https://github.com/h4ckf0r0day/obscura/releases/download/${OBSCURA_VERSION}" \
 && curl -fsSLO "${base}/obscura-x86_64-linux.tar.gz" \
 && curl -fsSLO "${base}/SHA256SUMS" \
 && grep -E '^[0-9a-f]{64}  obscura-x86_64-linux\.tar\.gz$' SHA256SUMS | sha256sum -c - \
 && tar xzf obscura-x86_64-linux.tar.gz \
 && test -x ./obscura \
 && ./obscura --version

FROM ubuntu:24.04
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --gid 65532 obscura \
 && useradd --uid 65532 --gid 65532 --no-create-home --shell /usr/sbin/nologin obscura \
 && install -d -o 65532 -g 65532 /tmp/obscura-data
COPY --from=download /tmp/obscura/obscura /usr/local/bin/obscura
COPY --from=download /tmp/obscura/obscura-worker /usr/local/bin/obscura-worker
USER 65532:65532
# Render injects PORT (default 10000). OBSCURA_CDP_TOKEN must be set in
# Render as a secret environment variable, at least 32 bytes. One worker
# keeps the free 512 MB instance from multiplying browser processes.
CMD ["sh", "-c", "exec /usr/local/bin/obscura serve --host 0.0.0.0 --port ${PORT:-10000} --storage-dir /tmp/obscura-data --workers 1"]
