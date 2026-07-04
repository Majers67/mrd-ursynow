FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
RUN mkdir -p data uploads/avatars uploads/documents uploads/attachments
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "backend/server.js"]
