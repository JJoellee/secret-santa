# Notification relay setup

ntfy.sh refuses publishes sent straight from a web page, so the Secret Santa page sends each
notification to this small Google Apps Script instead. The script checks it and forwards it to
ntfy.sh. It's free and needs no credit card.

You need: the family code, and the ntfy topic (it's in Firestore at `config/notify` → `ntfyTopic`).
Neither goes in this repository: both are kept in the script's settings.

## 1. Create the script

1. Go to <https://script.google.com> and sign in with your Google account.
2. Click **New project**. Click "Untitled project" at the top and name it `Secret Santa relay`.
3. Delete everything in `Code.gs`, paste in the contents of [`Code.gs`](Code.gs) from this folder, and click 💾 **Save**.

## 2. Add the secret settings

1. In the left sidebar click ⚙️ **Project Settings**.
2. Scroll to **Script Properties** → **Add script property**, and add two:
   - `FAMILY_CODE` = the family code
   - `NTFY_TOPIC` = the ntfy topic
3. Click **Save script properties**.

## 3. Send yourself a test

1. Go back to the **Editor** (`< >` in the sidebar).
2. In the toolbar's function menu pick **testNotification**, then click ▶ **Run**.
3. Google asks for permission. Click **Review permissions** and pick your account. If it says
   "Google hasn't verified this app", click **Advanced** → **Go to Secret Santa relay (unsafe)**.
   It's your own script; it only needs permission to reach ntfy.sh. Then click **Allow**.
4. Your subscribed devices should get **"Test from the relay"**. The log at the bottom shows
   `"detail":"sent"`.

## 4. Publish it as a web app

1. Click **Deploy** (top right) → **New deployment**.
2. Click ⚙️ next to "Select type" → **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**. "Anyone" is needed because family
   members aren't signed in; the script still refuses any request without the family code.
4. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

## 5. Point the page at it

1. In the Firebase console open Firestore → `families` → *your family code* → `config` → `notify`.
2. Click **Add field**: name `relayUrl`, type `string`, value the Web app URL. Click **Add**.
3. Optional: delete the old `ntfyTopic` field. The page no longer uses it, and only the script knows the topic now.

## 6. Check from the page

Open <https://jjoellee.github.io/secret-santa/?debug>, scroll to the bottom, and tap
**Send a test notification**. The panel should show `Relay loaded` and then `Sent`.

## Changing the script later

Edits are not live until you redeploy: **Deploy** → **Manage deployments** → ✏️ → Version:
**New version** → **Deploy**. The URL stays the same.

## What the relay refuses

- Requests without the right family code (`403`).
- More than 20 messages a minute or 300 a day (`429`).
- It only ever sends to the topic in its settings, trims titles to 100 and messages to 300
  characters, keeps only known tags, and replaces any link that doesn't point at the Secret Santa page.
