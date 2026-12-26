FROM node:20-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ .
COPY packages /packages
ENV NODE_ENV=production
EXPOSE 5001
CMD ["node", "app.js"]
