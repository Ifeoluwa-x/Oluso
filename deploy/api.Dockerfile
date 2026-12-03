FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages ./packages
COPY apps ./apps
RUN npm ci --omit=dev && npm cache clean --force
USER node
EXPOSE 4000
CMD ["node", "apps/api/src/server.ts"]
