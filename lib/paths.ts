import path from "node:path";

// job-app lives inside the job_bot folder; BOT_DIR can override that.
export const BOT_DIR = process.env.BOT_DIR || path.resolve(process.cwd(), "..");
export const DOCS = path.join(BOT_DIR, "Job_Documents");
export const BOT_DATA = path.join(DOCS, "06_Bot_Data");
export const LOG_CSV = path.join(BOT_DATA, "applications_log.csv");
export const PYTHON = path.join(BOT_DIR, ".venv", "bin", "python");
export const STATE_FILE = path.join(process.cwd(), ".runs.json");
