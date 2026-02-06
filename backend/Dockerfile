# Use a full Debian-based slim image for better compatibility with build tools
FROM node:20-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
# Cloud Run typically injects the PORT environment variable, defaulting to 8080
ENV PORT=8080

# 1. Install Runtimes: Python (with venv for safety) and Java
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-full \
    openjdk-17-jdk-headless \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# 2. Setup the application directory
WORKDIR /app

# Copy package files first to leverage Docker layer caching
COPY package*.json ./
RUN npm ci --only=production

# Copy the rest of the source code
COPY . .

# 3. Security & Permissions
# Create the /tmp/jobs directory and ensure the 'node' user can write to it.
# Cloud Run uses an in-memory /tmp, but we must ensure directory permissions are correct.
RUN mkdir -p /tmp/jobs && chown -R node:node /tmp/jobs

# 4. Port & User
EXPOSE 8080

# Use the 'node' user provided by the base image
USER node

# Start the application
CMD ["node", "index.js"]