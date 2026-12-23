# Notification relay setup

When someone leaves a post or a reply, the page sends it to this small Google Apps Script, which
checks it and emails the addresses in its settings. The Gmail app shows each email as a phone
notification. It's free and needs no credit card.

You need: the family code and the list of email addresses. Neither goes in this repository: both
are kept in the script's settings.

## 1. Create the script

1. Go to <https://script.google.com> and sign in with your Google account.
2. Click **New project**. Click "Untitled project" at the top and name it `Secret Santa relay`.
3. Delete everything in `Code.gs`, paste in the contents of [`Code.gs`](Code.gs) from this folder, and click 💾 **Save**.

## 2. Add the secret settings

1. In the left sidebar click ⚙️ **Project Settings**.
2. Scroll to **Script Properties** → **Add script property**, and add two:
   - `FAMILY_CODE` = the family code
   - `NOTIFY_EMAILS` = the addresses to email, separated by commas
3. Click **Save script properties**.

## 3. Send yourself a test

1. Go back to the **Editor** (`< >` in the sidebar).
2. In the toolbar's function menu pick **testNotification**, then click ▶ **Run**.
3. Google asks for permission. Click **Review permissions** and pick your account. If it says
   "Google hasn't verified this app", click **Advanced** → **Go to Secret Santa relay (unsafe)**.
   It's your own script; it only needs permission to send email as you. Then click **Allow**.
4. Everyone on the list should get an email **"✅ Test from the relay"**. The log at the bottom
   shows `"detail":"sent"`.

## 4. Publish it as a web app

1. Click **Deploy** (top right) → **New deployment**.
2. Click ⚙️ next to "Select type" → **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**. "Anyone" is needed because family
   members aren't signed in; the script still refuses any request without the family code.
4. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

## 5. Point the page at it

1. In the Firebase console open Firestore → `families` → *your family code* → `config` → `notify`.
2. Click **Add field**: name `relayUrl`, type `string`, value the Web app URL. Click **Add**.
3. Optional: delete the old `ntfyTopic` field. Nothing uses it any more.

## 6. Check from the page

Open <https://jjoellee.github.io/secret-santa/?debug>, enter the family code, wait for
`Relay loaded` at the bottom, and tap **Send a test notification**. The panel should show `Sent`.

## Changing the script later

Edits are not live until you redeploy: **Deploy** → **Manage deployments** → ✏️ → Version:
**New version** → **Deploy**. The URL stays the same. Changing Script Properties (like adding an
email address) needs no redeploy.

## Moving from the ntfy version

If you set the relay up before it sent email: paste the new `Code.gs` and save, add
`NOTIFY_EMAILS`, delete `NTFY_TOPIC`, run **testNotification** once to allow sending email, then
redeploy a new version as above. The URL stays the same.

## What the relay refuses

- Requests without the right family code (`403`).
- More than 10 emails a minute or 100 a day, or Gmail's own daily quota running out (`429`).
  A personal Google account may email about 100 recipients a day, and each address on the list
  counts: with 5 addresses that's about 20 notifications a day.
- It only ever emails the list in its settings, sends plain text only, trims subjects to 100 and
  messages to 300 characters, and replaces any link that doesn't point at the Secret Santa page.
