# Custom Nginx image with optimized configuration
FROM nginx:1.25-alpine

# Set build arguments
ARG BUILD_DATE
ARG VCS_REF

# Set metadata labels
LABEL maintainer="GLB Creator Team" \
      org.opencontainers.image.title="GLB Creator Nginx" \
      org.opencontainers.image.description="Nginx reverse proxy for GLB Creator application" \
      org.opencontainers.image.created=${BUILD_DATE} \
      org.opencontainers.image.revision=${VCS_REF} \
      org.opencontainers.image.version="1.0.0"

# Install additional packages
RUN apk add --no-cache \
    curl \
    openssl \
    && rm -rf /var/cache/apk/*

# Create necessary directories
RUN mkdir -p /etc/nginx/ssl /var/www/storage /var/cache/nginx

# Generate self-signed SSL certificate for development
RUN openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout /etc/nginx/ssl/key.pem \
    -out /etc/nginx/ssl/cert.pem \
    -subj "/C=US/ST=State/L=City/O=Organization/CN=localhost"

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Create common locations file
RUN echo '# Common location blocks for HTTP and HTTPS' > /etc/nginx/conf.d/common-locations.conf

# Set proper permissions
RUN chown -R nginx:nginx /var/www/storage /var/cache/nginx

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost/health || exit 1

# Expose ports
EXPOSE 80 443

# Start nginx
CMD ["nginx", "-g", "daemon off;"]