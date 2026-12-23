# Security notes

The page, its Firebase settings and this repository are public. That's normal for a Firebase app:
the Firebase API key only names the project, it isn't a password. What keeps the mailbox private is
the family code and the Firestore rules. Never commit the family code or the notification email addresses here.

## Audit, December 2026

| # | Finding | Risk | Status |
|---|---|---|---|
| 1 | The family code was 6 digits. Anyone who reads this page can see that the code is just a folder name in Firestore, and can try all 1,000,000 codes through Firestore's API in a few hours, with nothing to slow them down. | **High**: whoever finds it can read every post and reply. | Fixed by moving to a long random code (steps below). |
| 2 | Anyone with the code could write anything anywhere under the family: delete every post and person, change `config/notify`, store junk until the free quota fills up and the mailbox stops working. The hidden "remove" links only hid buttons. | **High** | Fixed by [`firestore.rules`](firestore.rules): each collection allows only what the page does, with shapes and sizes checked, and nothing can be deleted from the page. |
| 3 | A post's image could be any web address, so a crafted post could load a picture from someone's server and record the IP address of everyone who opens the mailbox. | Medium | Fixed: the page shows only images stored in the post, and the rules accept only those. |
| 4 | No Content-Security-Policy: if a bug ever let a post inject code, it could send data anywhere. | Low (no such bug found) | Fixed: the page may only talk to Firebase, Google Fonts and the notification relay. |
| 5 | The ntfy topic was readable by anyone with the code, so they could subscribe and see notification previews. | Low | Fixed: notifications are now emails sent by the relay, and the migration doesn't copy the old topic. |
| 6 | Displayed text (names, posts, replies) is always inserted as plain text, and stickers are checked against a fixed list. | — | No issue found. |
| 7 | The relay ([`notify-relay/Code.gs`](notify-relay/Code.gs)) checks the family code, only emails the list in its settings, sends plain text, and limits sizes and rate. | — | No issue found. |

## Moving to the new code

The new code goes in the Firebase console and in the relay settings, never in this repository.

1. **Open a short window for the move.** In Firebase console → Firestore → **Rules**, replace
   everything with [`firestore.rules`](firestore.rules), put the new code in place of
   `__FAMILY_CODE__`, then add this block right after the `match /databases/{database}/documents {`
   line (with the old and new codes filled in), and **Publish**:

   ```
   // TEMPORARY, only for moving to the new code. It stops working on its own on Dec 25.
   match /families/{code}/{path=**} {
     allow read: if code == 'OLD_CODE';
     allow write: if code == 'NEW_CODE' && request.time < timestamp.date(2026, 12, 25);
   }
   ```

2. **Copy the mailbox**: `node tools/migrate-family.mjs OLD_CODE NEW_CODE --write`. Run it without
   `--write` first to see the counts.
3. **Close the window.** Remove the temporary block from the rules and **Publish** again.
4. **Update the relay.** In the Apps Script project → Project Settings → Script Properties, set
   `FAMILY_CODE` to the new code. No redeploy needed.
5. **Share the new link** with the family:
   `https://jjoellee.github.io/secret-santa/#k=NEW_CODE`. Opening it once saves the code on the
   device, and the code is removed from the address bar right away. Devices that saved the old code
   will see the code screen once, until they open the link.
6. When everyone has moved over, you can delete the old `families/OLD_CODE` folder in the console.

## Also worth doing (optional, in Google Cloud / Firebase console)

- **Restrict the API key to the site.** Google Cloud console → APIs & Services → Credentials →
  the "Browser key" → Application restrictions: **Websites**, add `https://jjoellee.github.io/*`.
  This stops casual use of the key from other sites. It's not airtight (the check can be faked
  outside a browser), which is why the long code matters most.
- **Firebase App Check** with reCAPTCHA makes scripted access much harder still, but needs a code
  change and a reCAPTCHA key; ask if you want it.

## Testing the rules

The rules were checked against the Firestore emulator with 45 cases: everything the page does is
allowed, and wrong codes, deletes, extra fields, oversized text, remote images, vote stuffing, other
collections and edits to settings are refused.
