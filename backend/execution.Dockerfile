# Use a slim stable Debian base
FROM debian:bookworm-slim

# 1. Avoid interactive prompts during build
ENV DEBIAN_FRONTEND=noninteractive

# 2. Install Python and Java (OpenJDK)
# We install 'python3-minimal' and 'openjdk-17-jdk-headless' to save space
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    openjdk-17-jdk-headless \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# 3. Install Node.js (LTS Version)
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

# 4. Create a non-privileged sandbox user
# This prevents code from running as 'root' inside the container
RUN useradd -m -s /bin/bash sandbox
USER sandbox
WORKDIR /home/sandbox

# 5. Metadata
LABEL description="Polyglot Code Execution Runner for Node, Python, and Java"
LABEL version="1.0"

# Default command (overridden by your service's dockerCmd)
CMD ["/bin/bash"]