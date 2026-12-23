/**
 * Secret Santa notification relay (Google Apps Script web app).
 *
 * The page posts here when someone leaves a post or a reply, and this script emails the people
 * listed in its settings. The Gmail app then shows it as a phone notification.
 *
 * Lockdown:
 *  - The family code and the email addresses live in Script Properties, never in a request.
 *    The relay only ever emails that list.
 *  - A request without the right family code is refused.
 *  - Subjects and messages are limited in size and sent as plain text; links must point at the
 *    Secret Santa page.
 *  - At most MAX_PER_MINUTE and MAX_PER_DAY emails are sent (Gmail allows a personal account
 *    about 100 recipients a day; each address on the list counts).
 *
 * Script Properties to set (Project Settings > Script Properties):
 *   FAMILY_CODE    the family code people type to open the mailbox
 *   NOTIFY_EMAILS  the addresses to email, separated by commas
 */

var PAGE_PREFIX = "https://jjoellee.github.io/secret-santa/";
var ALLOWED_TAGS = ["gift", "speech_balloon", "white_check_mark"];
var MAX_TITLE = 100;
var MAX_MESSAGE = 300;
var MAX_PER_MINUTE = 10;
var MAX_PER_DAY = 100;
var TAG_EMOJI = { gift: "🎁", speech_balloon: "💬", white_check_mark: "✅" };

function doPost(e) {
  try {
    var props = PropertiesService.getScriptProperties();
    var code = props.getProperty("FAMILY_CODE");
    var emails = String(props.getProperty("NOTIFY_EMAILS") || "").split(",")
      .map(function (x) { return x.trim(); })
      .filter(function (x) { return /^[^@\s,]+@[^@\s,]+\.[^@\s,]+$/.test(x); });
    if (!code || !emails.length) return reply_(500, "relay not configured: set FAMILY_CODE and NOTIFY_EMAILS");

    var req;
    try { req = JSON.parse((e && e.postData && e.postData.contents) || ""); }
    catch (err) { return reply_(400, "body is not JSON"); }
    if (!req || typeof req !== "object") return reply_(400, "body is not JSON");

    if (typeof req.code !== "string" || req.code !== code) return reply_(403, "wrong family code");

    var title = clean_(req.title, MAX_TITLE);
    var message = clean_(req.message, MAX_MESSAGE);
    if (!message) return reply_(400, "message is empty");

    var tags = Array.isArray(req.tags)
      ? req.tags.filter(function (t) { return ALLOWED_TAGS.indexOf(t) !== -1; }).slice(0, 3)
      : [];
    var click = (typeof req.click === "string" && req.click.indexOf(PAGE_PREFIX) === 0 && req.click.length <= 300)
      ? req.click : PAGE_PREFIX;

    var limited = overLimit_();
    if (limited) return reply_(429, limited);

    if (MailApp.getRemainingDailyQuota() < emails.length) return reply_(429, "Gmail's daily email quota is used up");

    var emoji = tags.length ? TAG_EMOJI[tags[0]] + " " : "";
    MailApp.sendEmail({
      to: emails.join(","),
      subject: emoji + (title || "Secret Santa").replace(/\s+/g, " "),
      body: message + "\n\nOpen the mailbox: " + click,
      name: "Secret Santa mailbox"
    });
    return reply_(200, "sent");
  } catch (err) {
    return reply_(500, "relay error: " + String(err && err.message || err).slice(0, 200));
  }
}

/* Lets you open the web app URL in a browser to check that it is deployed. */
function doGet() {
  return reply_(200, "Secret Santa relay is running. It only accepts POST requests from the page.");
}

/* Run this once from the editor (select it, click Run) to send yourself a test notification
   and to grant the script permission to send email for you. */
function testNotification() {
  var code = PropertiesService.getScriptProperties().getProperty("FAMILY_CODE");
  var out = doPost({ postData: { contents: JSON.stringify({
    code: code, title: "Test from the relay", message: "If you see this, the relay works.", tags: ["white_check_mark"]
  }) } });
  Logger.log(out.getContent());
}

function clean_(v, max) {
  if (typeof v !== "string") return "";
  // drop control characters except line breaks, then trim to size
  return v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").trim().slice(0, max);
}

/* Counts forwarded messages per minute and per day. Returns an error text when over a limit. */
function overLimit_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var cache = CacheService.getScriptCache();
    var now = new Date();
    var minuteKey = "m" + Math.floor(now.getTime() / 60000);
    var dayKey = "d" + Utilities.formatDate(now, "Asia/Beirut", "yyyyMMdd");
    // the day count is kept in Script Properties because cache entries expire after 6 hours
    var props = PropertiesService.getScriptProperties();
    var day = (props.getProperty("COUNT_DAY") || "").split(":");
    var perDay = day[0] === dayKey ? Number(day[1] || 0) : 0;
    var perMinute = Number(cache.get(minuteKey) || 0);
    if (perMinute >= MAX_PER_MINUTE) return "too many messages this minute";
    if (perDay >= MAX_PER_DAY) return "daily limit reached";
    cache.put(minuteKey, String(perMinute + 1), 120);
    props.setProperty("COUNT_DAY", dayKey + ":" + (perDay + 1));
    return "";
  } finally {
    lock.releaseLock();
  }
}

function reply_(status, text) {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: status === 200, status: status, detail: text }))
    .setMimeType(ContentService.MimeType.JSON);
}
