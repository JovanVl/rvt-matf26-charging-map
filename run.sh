#!/bin/sh
set -eu

sudo -v
sudo docker compose up -d
sudo ./bin/npm install
sudo ./bin/npm run deploy
sudo ./bin/npm run invoke -- syncChargers
PAGE_URL="$(sudo ./bin/npm run upload | tail -n 1)"
firefox "$PAGE_URL" >/dev/null 2>&1 &
exit 0