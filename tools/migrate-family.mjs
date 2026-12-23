// Copies a family's mailbox from one family code to another, through Firestore's REST API.
//
//   node tools/migrate-family.mjs <old code> <new code>            # dry run: only counts
//   node tools/migrate-family.mjs <old code> <new code> --write    # copies
//
// The rules must allow reading the old code and writing the new one while this runs (see SECURITY.md).
// Documents keep their ids, so posts still point at the right people and replies at the right posts.
// The old ntfy topic is not copied: notifications are emailed by the relay now.

const KEY = "AIzaSyDqFpwKtMKpPT9mUu-htVtm_3xArZbvbkY";
const ROOT = "https://firestore.googleapis.com/v1/projects/secret-santa-c2aca/databases/(default)/documents";
const [oldCode, newCode, flag] = process.argv.slice(2);
const write = flag === "--write";
if (!oldCode || !newCode) { console.error("usage: node tools/migrate-family.mjs <old code> <new code> [--write]"); process.exit(1); }

async function api(url, opts = {}) {
  const res = await fetch(url + (url.includes("?") ? "&" : "?") + "key=" + KEY,
    { ...opts, headers: { "content-type": "application/json" } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${opts.method || "GET"} ${url.replace(ROOT, "")}: HTTP ${res.status} ${body.error?.message || ""}`);
  return body;
}

async function list(path) {
  const docs = []; let token = "";
  do {
    const r = await api(`${ROOT}/${path}?pageSize=300${token ? "&pageToken=" + token : ""}`);
    docs.push(...(r.documents || [])); token = r.nextPageToken || "";
  } while (token);
  return docs;
}

let copied = 0;
async function copy(doc) {
  const rel = doc.name.split(`/documents/families/${oldCode}/`)[1];
  const fields = { ...doc.fields };
  if (rel === "config/notify") delete fields.ntfyTopic;
  if (write) await api(`${ROOT}/families/${newCode}/${rel}`, { method: "PATCH", body: JSON.stringify({ fields }) });
  copied++;
}

const counts = {};
for (const col of ["people", "config", "posts", "replies", "wyr", "notifyLog"]) {
  let docs;
  try { docs = await list(`families/${oldCode}/${col}`); }
  catch (e) { console.log(`${col}: skipped (${e.message})`); continue; }
  counts[col] = docs.length;
  for (const d of docs) await copy(d);
  if (col === "posts") {
    let parts = 0;
    for (const d of docs) {
      if (d.fields?.kind?.stringValue !== "voice") continue;
      const id = d.name.split("/").pop();
      for (const p of await list(`families/${oldCode}/audio/${id}/parts`)) { await copy(p); parts++; }
    }
    counts["audio parts"] = parts;
  }
}
console.log(counts);
console.log(write ? `Copied ${copied} documents to the new code.` : `Dry run: ${copied} documents would be copied. Add --write to copy.`);
