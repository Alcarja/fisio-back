import { runDomainJob } from "./domains.js";
import { logError } from "./logError.js";
import { runReminderJob } from "./reminders.js";

// Every background job (reminders, own domains) runs on ONE schedule: every
// two hours from 08:00 to 22:00, Madrid time, and never from 00:00 to 08:00.
//
// Why: the database is Neon, which only suspends (and stops billing compute)
// after a few minutes without queries. A job every few minutes kept it awake
// all day. Now it wakes up 8 times a day, every job runs in that same wake-up,
// and it sleeps all night. Don't add a job with its own timer: add it here.

const TIME_ZONE = "Europe/Madrid";
const RUN_HOURS = new Set([8, 10, 12, 14, 16, 18, 20, 22]);
const HOUR_MS = 3_600_000;

const madridHour = (date: Date) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(date));

// The next scheduled run strictly after `now`. Madrid's UTC offset is always
// whole hours, so every whole UTC hour is a whole Madrid hour
export function nextRunAfter(now: Date): Date {
  let candidate = Math.floor(now.getTime() / HOUR_MS) * HOUR_MS + HOUR_MS;
  while (!RUN_HOURS.has(madridHour(new Date(candidate)))) candidate += HOUR_MS;
  return new Date(candidate);
}

export function startBackgroundJobs() {
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      const now = new Date();
      // Reminders due before the next run go out now (sent early, never late)
      const nextRun = nextRunAfter(now);
      await runReminderJob(now, nextRun).catch((error) => logError("[jobs] reminders failed", error));
      await runDomainJob(now).catch((error) => logError("[jobs] domains failed", error));
    } finally {
      running = false;
    }
  };

  const scheduleNext = () => {
    const at = nextRunAfter(new Date());
    console.log(`[jobs] next run ${at.toISOString()}`);
    // setTimeout, not setInterval: the gap changes (2 h by day, 10 h at night)
    setTimeout(async () => {
      await run();
      scheduleNext();
    }, at.getTime() - Date.now());
  };

  // A restart (deploy) between runs: catch up once, unless it's night
  if (madridHour(new Date()) >= 8) setTimeout(run, 30_000);
  scheduleNext();
}
