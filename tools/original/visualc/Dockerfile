FROM debian:12-slim
RUN dpkg --add-architecture i386 && apt-get update && apt-get install -y --no-install-recommends wine wine32:i386 binutils && rm -rf /var/lib/apt/lists/*
