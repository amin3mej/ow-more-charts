FROM oven/bun:1.4-alpine AS build
RUN apk add --no-cache curl
WORKDIR /addon
COPY LICENSE ./
COPY scripts/apply-portal.mjs scripts/portal-line.mjs scripts/
COPY src src/
COPY server server/
COPY overlay overlay/
RUN mkdir /upstream \
    && curl --fail --silent --show-error --location https://codeload.github.com/the-momentum/open-wearables/tar.gz/183e8cc4f6de897dbd288c93d49a691f2cf721ae -o /tmp/ow.tar.gz \
    && tar -xzf /tmp/ow.tar.gz --strip-components=1 -C /upstream \
    && rm /tmp/ow.tar.gz \
    && bun scripts/apply-portal.mjs /upstream --archive
WORKDIR /upstream/frontend
RUN bun run build

FROM oven/bun:1.4-alpine
WORKDIR /app
COPY --from=build /upstream/frontend/package.json /upstream/frontend/bun.lock ./
RUN bun install --frozen-lockfile --production
COPY --from=build /upstream/frontend/build ./build
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
EXPOSE 3000
CMD ["bun", "./build/index.js"]
