const cron = require("node-cron");
const EmailLog = require("../models/EmailLog");
const { attemptSend } = require("../services/emailService");

const MAX_RETRIES = Number(process.env.MAX_EMAIL_RETRIES || 5);

async function retryFailedEmails() {
  const queued = await EmailLog.find({
    status: { $in: ["pending", "failed"] },
    attempts: { $lt: MAX_RETRIES },
  })
    .sort({ createdAt: 1 })
    .limit(100);

  for (const log of queued) {
    await attemptSend(log);
  }

  // Anything that has exhausted retries is marked abandoned so it stops being retried,
  // but remains visible/auditable for manual follow-up.
  await EmailLog.updateMany(
    { status: "failed", attempts: { $gte: MAX_RETRIES } },
    { status: "abandoned" }
  );
}

function start() {
  const schedule = process.env.EMAIL_RETRY_CRON || "*/10 * * * *";
  cron.schedule(schedule, async () => {
    try {
      await retryFailedEmails();
    } catch (err) {
      console.error("[emailRetryJob] error:", err.message);
    }
  });
  console.log(`[emailRetryJob] scheduled with cron "${schedule}"`);
}

module.exports = { start, retryFailedEmails };
