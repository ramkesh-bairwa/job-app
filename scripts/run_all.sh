#!/bin/zsh
# Every category, one after another (one Chrome at a time keeps the Mac's memory safe).
# Each step stops at its own daily limit from the config, then the next one starts.
cd "${0:A:h}/../.." || exit 1
CFG=Job_Documents/06_Bot_Data/config_jaipur.yaml
STEPS=(${=RUN_ALL_STEPS:-naukri linkedin intl direct email})
stopped=0
trap 'stopped=1; [ -n "$child" ] && kill -TERM $child 2>/dev/null' TERM INT
for p in $STEPS; do
  [ $stopped = 1 ] && break
  echo "[$(date +%T)] ===== STEP: $p ====="
  .venv/bin/python -u job_bot.py --config $CFG --platform $p --headless &
  child=$!
  wait $child
  child=""
  sleep 5   # job_bot closes its own Chrome (plus its watchdog); give it a moment before the next step
done
echo "[$(date +%T)] ===== ALL STEPS DONE ====="
