# --- JK Affiliates price-refresh worker -------------------------------------
# A small, self-contained container that runs the worker once and exits.
# Great for learning Docker and for running on a free always-on host
# (Oracle Cloud Free VM, Google Cloud Run job, etc.).
#
# Build:  docker build -t jk-price-refresh .
# Run:    docker run --rm --env-file .env jk-price-refresh
# Dry:    docker run --rm --env-file .env jk-price-refresh npm run dry-run
# ---------------------------------------------------------------------------
FROM node:22-slim

WORKDIR /app

# Install dependencies first (cached layer — only re-runs when these change).
# We install all deps because the worker runs TypeScript directly via `tsx`.
COPY package.json ./
RUN npm install --no-audit --no-fund && npm cache clean --force

# Copy the source.
COPY tsconfig.json ./
COPY src ./src

# Default command: run the refresh once.
CMD ["npm", "start"]