#!/usr/bin/env bash
# Run on the VPS (requires the sudo password interactively):
#   ssh ster@95.128.71.94
#   ~/waze-checker/deploy/install-nginx.sh
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
DOMAIN="waze-checker.ster.by"

sudo cp "$DIR/nginx-waze-checker.conf" /etc/nginx/sites-available/waze-checker
sudo ln -sf /etc/nginx/sites-available/waze-checker /etc/nginx/sites-enabled/waze-checker
sudo nginx -t
sudo systemctl reload nginx
if [[ ! -d "/etc/letsencrypt/live/$DOMAIN" ]]; then
  sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect \
    || sudo certbot --nginx -d "$DOMAIN"
fi
echo "NGINX_OK — https://$DOMAIN/"
