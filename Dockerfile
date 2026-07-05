FROM node:20-alpine
RUN apk add --no-cache python3 py3-pip git

WORKDIR /app

# Copy dependency files first (for layer caching)
COPY package.json ./
COPY web/package.json ./web/
COPY library/requirements.txt ./library/

# Install dependencies
RUN npm link 2>/dev/null || true
RUN cd web && npm install --production
RUN pip3 install -r library/requirements.txt 2>/dev/null || echo "Warning: Python deps not available on Alpine"

# Copy source
COPY cli/ ./cli/
COPY components/ ./components/
COPY library/ ./library/
COPY web/ ./web/
COPY docs/ ./docs/
COPY templates/ ./templates/

ENV PORT=3000
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1

CMD ["node", "web/server.js"]
