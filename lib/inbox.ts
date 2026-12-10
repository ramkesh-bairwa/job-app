import { ImapFlow } from "imapflow";

export type Mail = { uid: number; from: string; fromEmail: string; subject: string; date: string; kind: string };

// What a job-related email looks like, roughly. Order matters: first match wins.
const KINDS: [string, RegExp][] = [
  ["Interview", /interview|schedule a call|next round|assessment|coding test|codesignal|hackerrank|technical round/i],
  ["Rejected", /unfortunately|not (be )?moving forward|other candidates|not selected|regret|position has been filled/i],
  ["Bounced", /undeliverable|delivery status notification|mail delivery failed|address not found/i],
  ["Applied", /application (received|submitted|was sent)|thank(s| you) for (applying|your application|your interest)|applied to/i],
  ["Recruiter", /recruiter|hiring|opportunit|job opening|your profile|shortlist/i],
];

export function kindOf(subject: string, from: string): string | null {
  const s = `${subject} ${from}`;
  for (const [k, re] of KINDS) if (re.test(s)) return k;
  if (/naukri|linkedin|greenhouse|lever\.co|ashbyhq|workday|darwinbox|zappyhire/i.test(from)) return "Job site";
  return null;
}

/** Job-related emails from the last `days` days of the Gmail inbox (read-only). */
export async function jobMails(days = 14, max = 150): Promise<Mail[]> {
  const pass = process.env.JOB_BOT_EMAIL_PASSWORD;
  const user = process.env.JOB_BOT_EMAIL_USER;
  if (!user) throw new Error("JOB_BOT_EMAIL_USER is not set in .env.local, so the inbox can't be read.");
  if (!pass) throw new Error("JOB_BOT_EMAIL_PASSWORD is not set, so the inbox can't be read.");
  const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass }, logger: false });
  await client.connect();
  const out: Mail[] = [];
  try {
    const lock = await client.getMailboxLock("INBOX", { readOnly: true });
    try {
      const since = new Date(Date.now() - days * 86400_000);
      const uids = (await client.search({ since }, { uid: true })) || [];
      const recent = uids.slice(-600);
      if (recent.length) {
        for await (const m of client.fetch(recent, { envelope: true, uid: true }, { uid: true })) {
          const env = m.envelope;
          if (!env) continue;
          const f = env.from?.[0];
          const from = f?.name || f?.address || "";
          const subject = env.subject || "";
          const kind = kindOf(subject, `${from} ${f?.address || ""}`);
          if (!kind) continue;
          out.push({ uid: m.uid, from, fromEmail: f?.address || "", subject, date: (env.date || new Date()).toISOString(), kind });
        }
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, max);
}
