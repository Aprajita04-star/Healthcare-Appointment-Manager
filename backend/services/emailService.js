const nodemailer = require("nodemailer");
const EmailLog = require("../models/EmailLog");

let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

const templates = {
  booking_confirmation: ({ name, doctorName, startTime }) => ({
    subject: "Appointment Confirmed",
    html: `<p>Hi ${name},</p><p>Your appointment with Dr. ${doctorName} on ${startTime} is confirmed.</p>`,
  }),
  appointment_reminder: ({ name, doctorName, startTime }) => ({
    subject: "Appointment Reminder",
    html: `<p>Hi ${name},</p><p>Reminder: your appointment with Dr. ${doctorName} is at ${startTime}.</p>`,
  }),
  appointment_cancelled: ({ name, doctorName, withName, startTime, reason }) => ({
    subject: "Appointment Cancelled",
    html: `<p>Hi ${name},</p><p>Your appointment with ${withName || `Dr. ${doctorName}`} on ${startTime} was cancelled.${
      reason ? ` Reason: ${reason}` : ""
    }</p>`,
  }),
  appointment_rescheduled: ({ name, doctorName, withName, oldStartTime, newStartTime }) => ({
    subject: "Appointment Rescheduled",
    html: `<p>Hi ${name},</p><p>Your appointment with ${withName || `Dr. ${doctorName}`} has moved from ${oldStartTime} to ${newStartTime}.</p>`,
  }),
  doctor_leave_notice: ({ name, doctorName, startTime }) => ({
    subject: "Appointment Affected by Doctor Leave",
    html: `<p>Hi ${name},</p><p>Dr. ${doctorName} is unavailable on ${startTime}. Please rebook at your convenience.</p>`,
  }),
  medication_reminder: ({ name, medicine, dosage, instructions }) => ({
    subject: `Medication Reminder: ${medicine}`,
    html: `<p>Hi ${name},</p><p>Time to take ${medicine} (${dosage}). ${instructions || ""}</p>`,
  }),
  post_visit_summary: ({ name, summaryText, medicationSchedule, followUpSteps }) => ({
    subject: "Your Visit Summary",
    html: `<p>Hi ${name},</p><p>${summaryText}</p><p><b>Medication:</b> ${medicationSchedule}</p><p><b>Follow-up:</b> ${followUpSteps}</p>`,
  }),
};

/**
 * Queues an email for the background worker. The EmailLog collection is the
 * durable queue; jobs pull pending/failed rows and retry them without blocking
 * booking, cancellation, or prescription flows on SMTP availability.
 */
async function sendEmail(to, template, payload, relatedAppointment = null) {
  const build = templates[template];
  if (!build) throw new Error(`Unknown email template: ${template}`);
  const { subject } = build(payload);

  return EmailLog.create({
    to,
    subject,
    template,
    payload,
    relatedAppointment,
    status: "pending",
  });
}

async function attemptSend(log, html) {
  const builtHtml = html || templates[log.template](log.payload).html;
  try {
    await getTransporter().sendMail({
      from: process.env.EMAIL_FROM,
      to: log.to,
      subject: log.subject,
      html: builtHtml,
    });
    log.status = "sent";
    log.sentAt = new Date();
    log.lastError = null;
  } catch (err) {
    log.status = "failed";
    log.lastError = err.message;
  }
  log.attempts += 1;
  log.lastAttemptAt = new Date();
  await log.save();
  return log;
}

module.exports = { sendEmail, attemptSend, templates };
