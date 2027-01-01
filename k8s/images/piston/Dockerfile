# Piston on a supported system. Upstream's newest image is Debian 10 with Node 15, both without security updates.
# The API source and the Isolate commit are upstream's own; only what they run on is newer. After any change run
# scripts/piston-check.py on staging (docs/labs.md, "Piston sandbox").
FROM ghcr.io/engineer-man/piston@sha256:2f66b7456189c4d713aa986d98eccd0b6ee16d26c7ec5f21b30e942756fd127a AS upstream

FROM buildpack-deps:bookworm@sha256:7b33840603e93b1a5ce7bcca1ea536e8bfcc2c2916f176a361641678fb125e4a AS isolate
RUN apt-get update && apt-get install -y --no-install-recommends libcap-dev
RUN git clone https://github.com/envicutor/isolate.git /tmp/isolate \
 && cd /tmp/isolate && git checkout af6db68042c3aa0ded80787fbb78bc0846ea2114 && make -j"$(nproc)" install

FROM node:26-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214
# The language packages were built on Debian 10. gcc serves Go's cgo, rename the TypeScript package's compile script; the
# rest is what student programs link to.
RUN apt-get update && apt-get upgrade -y \
 && apt-get install -y --no-install-recommends gcc libc6-dev libcap2 libgomp1 libsqlite3-0 libxext6 locales procps rename \
 && rm -rf /var/lib/apt/lists/* \
 && sed -i '/en_US.UTF-8/s/^# //' /etc/locale.gen && locale-gen \
 && useradd -M piston
# Python 3.12 from the package index loads these Debian 10 versions, which Debian 12 no longer has. Only code inside the
# jail uses them, and it has no network.
COPY --from=upstream /usr/lib/x86_64-linux-gnu/libffi.so.6 /usr/lib/x86_64-linux-gnu/libssl.so.1.1 /usr/lib/x86_64-linux-gnu/libcrypto.so.1.1 /usr/lib/x86_64-linux-gnu/
COPY --from=upstream /lib/x86_64-linux-gnu/libreadline.so.7 /usr/lib/x86_64-linux-gnu/
COPY --from=isolate /usr/local/bin/isolate /usr/local/bin/
COPY --from=isolate /usr/local/etc/isolate /usr/local/etc/isolate
WORKDIR /piston_api
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /root/.npm
COPY --from=upstream /piston_api/src ./src
CMD ["/piston_api/src/docker-entrypoint.sh"]
EXPOSE 2000/tcp
