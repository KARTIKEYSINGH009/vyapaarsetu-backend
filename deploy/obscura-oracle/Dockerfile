# Obscura's official Docker image does not publish its architecture support
# clearly enough to assume linux/arm64. Build the same pinned upstream
# release from its official ARM64 archive instead, verifying SHA256SUMS.
FROM ubuntu:24.04 AS download
ARG OBSCURA_VERSION=v0.3.0
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl tar \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /tmp/obscura
RUN base="https://github.com/h4ckf0r0day/obscura/releases/download/${OBSCURA_VERSION}" \
 && curl -fsSLO "${base}/obscura-aarch64-linux.tar.gz" \
 && curl -fsSLO "${base}/SHA256SUMS" \
 && grep -E '^[0-9a-f]{64}  obscura-aarch64-linux\.tar\.gz$' SHA256SUMS | sha256sum -c - \
 && tar xzf obscura-aarch64-linux.tar.gz \
 && test -x ./obscura \
 && ./obscura --version

FROM ubuntu:24.04
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --gid 65532 obscura \
 && useradd --uid 65532 --gid 65532 --no-create-home --shell /usr/sbin/nologin obscura \
 && install -d -o 65532 -g 65532 /data
COPY --from=download /tmp/obscura/obscura /usr/local/bin/obscura
COPY --from=download /tmp/obscura/obscura-worker /usr/local/bin/obscura-worker
USER 65532:65532
EXPOSE 9222
ENTRYPOINT ["/usr/local/bin/obscura"]
CMD ["serve", "--host", "0.0.0.0", "--port", "9222", "--storage-dir", "/data", "--workers", "2"]
