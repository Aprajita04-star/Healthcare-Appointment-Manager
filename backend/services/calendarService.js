const { google } = require("googleapis");
const User = require("../models/User");

function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getAuthUrl(state) {
  const oAuth2Client = getOAuthClient();
  return oAuth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/calendar.events"],
    state,
  });
}

async function exchangeCodeForTokens(code, userId) {
  const oAuth2Client = getOAuthClient();
  const { tokens } = await oAuth2Client.getToken(code);
  await User.findByIdAndUpdate(userId, { googleTokens: tokens });
  return tokens;
}

async function getClientForUser(userId) {
  const user = await User.findById(userId).select("+googleTokens");
  if (!user || !user.googleTokens || !user.googleTokens.access_token) return null;

  const oAuth2Client = getOAuthClient();
  oAuth2Client.setCredentials(user.googleTokens);

  oAuth2Client.on("tokens", async (tokens) => {
    const merged = { ...user.googleTokens, ...tokens };
    await User.findByIdAndUpdate(userId, { googleTokens: merged });
  });

  return oAuth2Client;
}

async function createEvent(userId, { summary, description, startTime, endTime, attendees = [] }) {
  const auth = await getClientForUser(userId);
  if (!auth) return null; // user hasn't connected Google Calendar - fail gracefully

  const calendar = google.calendar({ version: "v3", auth });
  const event = await calendar.events.insert({
    calendarId: "primary",
    requestBody: {
      summary,
      description,
      start: { dateTime: startTime },
      end: { dateTime: endTime },
      attendees,
    },
  });
  return event.data.id;
}

async function updateEvent(userId, eventId, { summary, description, startTime, endTime }) {
  const auth = await getClientForUser(userId);
  if (!auth || !eventId) return null;

  const calendar = google.calendar({ version: "v3", auth });
  const event = await calendar.events.patch({
    calendarId: "primary",
    eventId,
    requestBody: {
      summary,
      description,
      start: startTime ? { dateTime: startTime } : undefined,
      end: endTime ? { dateTime: endTime } : undefined,
    },
  });
  return event.data.id;
}

async function deleteEvent(userId, eventId) {
  try {
    const auth = await getClientForUser(userId);
    if (!auth || !eventId) return;

    const calendar = google.calendar({ version: "v3", auth });
    await calendar.events.delete({ calendarId: "primary", eventId });
  } catch (err) {
    // Event may already be gone - do not break the calling flow
    console.warn("[calendar] delete failed:", err.message);
  }
}

module.exports = { getAuthUrl, exchangeCodeForTokens, createEvent, updateEvent, deleteEvent };
