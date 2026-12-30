#!/bin/sh
sudo -A -v
sudo -A docker compose up -d
sudo -A ./bin/npm install
sudo -A ./bin/npm run deploy
sudo -A ./bin/npm run invoke -- syncChargers
PAGE_URL="$(sudo -A ./bin/npm run upload | tail -n 1)"
firefox "$PAGE_URL" >/dev/null 2>&1 &
exit 0