FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

# Combine all installs into one block to minimize image layers
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    openjdk-17-jdk-headless \
    curl \
    ca-certificates \
    build-essential \ 
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Create sandbox user
RUN useradd -m -s /bin/bash sandbox

# Set permissions for the sandbox home
WORKDIR /home/sandbox
RUN chown -R sandbox:sandbox /home/sandbox

USER sandbox

LABEL description="Polyglot Code Execution Runner"
LABEL version="1.1"

CMD ["/bin/bash"]