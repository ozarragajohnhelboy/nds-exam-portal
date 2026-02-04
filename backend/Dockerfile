# Use Node.js 20 LTS as the base image
FROM node:20-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of your backend code
COPY . .

# Expose the port your backend runs on
EXPOSE 5000

# Start the application
CMD ["npm", "run", "dev"]