# Use Node.js as the base since it's the most common for your system
FROM node:18-slim

# Install Python and OpenJDK (Java)
# we use --no-install-recommends to keep the image slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    default-jdk \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Set the working directory inside the container
WORKDIR /home/sandbox

# Create a non-root user for extra security
RUN useradd -m sandboxuser
USER sandboxuser

# This container will just stay idle or wait for commands
CMD ["/bin/bash"]