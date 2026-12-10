#!/bin/zsh
# Restarts the Next.js server (port 3001) if it stops answering. Checks every 30 seconds.
cd "${0:A:h}/.." || exit 1
export PATH=/opt/homebrew/bin:$PATH
while true; do
  if ! curl -s -o /dev/null --max-time 10 http://127.0.0.1:3001/login; then
    echo "[$(date '+%F %T')] server down, starting it"
    pkill -f "next start -p 3001" 2>/dev/null
    nohup npm start >> ~/Library/Logs/job-app/server.log 2>&1 &
    sleep 20
  fi
  sleep 30
done
