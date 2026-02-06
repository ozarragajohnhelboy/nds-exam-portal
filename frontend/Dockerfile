# --- Stage 1: Build Stage ---
FROM node:20-bookworm-slim AS build-stage

WORKDIR /app

# Leverage Docker cache by copying package files first
COPY package*.json ./
RUN npm ci

# Copy source and build the production assets
COPY . .
# This creates the /app/dist (or /app/build) folder
RUN npm run build

# --- Stage 2: Production Stage ---
FROM nginx:stable-alpine

# 1. Move build assets to Nginx html folder
# Check if your project builds to 'dist' (Vite) or 'build' (CRA) and adjust accordingly
COPY --from=build-stage /app/dist /usr/share/nginx/html

# 2. Use the TEMPLATE directory for dynamic configuration
# Nginx's entrypoint script will automatically run 'envsubst' on this file
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

# 3. Set default Environment Variables (Cloud Run will override these)
ENV PORT=8080
ENV BACKEND_URL=https://placeholder-api.a.run.app
ENV BACKEND_HOST=placeholder-api.a.run.app

# 4. Inform Cloud Run about the port
EXPOSE 8080

# The default Nginx entrypoint takes care of the template conversion
CMD ["nginx", "-g", "daemon off;"]