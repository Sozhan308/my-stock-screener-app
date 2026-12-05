FROM mcr.microsoft.com/devcontainers/python:3.12-bookworm

# Keep uv in sync with the version used by the production image.
COPY --from=ghcr.io/astral-sh/uv:0.10.0 /uv /uvx /usr/local/bin/

# Make is used by the repository's makefile targets.
RUN apt-get update \
    && apt-get install -y --no-install-recommends make \
    && rm -rf /var/lib/apt/lists/*
