// Phone alerts for parents (standard Web Push, RFC 8291 + RFC 8292).
// No outside account is needed: the signing key is made once and kept in the
// school's own database. Built on node:crypto, with no extra package.
import crypto from "node:crypto";
import { query } from "./db/pool.js";

const b64u = (buffer) => Buffer.from(buffer).toString("base64url");
const unb64u = (text) => Buffer.from(String(text), "base64url");

export async function setting(key) {
  const found = await query(`select value from app_settings where key = $1`, [key]);
  return found.rows[0]?.value ?? "";
}

export async function saveSetting(key, value) {
  await query(
    `insert into app_settings (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, value],
  );
}

export function makeVapidKeys() {
  const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = privateKey.export({ format: "jwk" });
  const publicKey = Buffer.concat([Buffer.from([4]), unb64u(jwk.x), unb64u(jwk.y)]);
  return { publicKey: b64u(publicKey), privateKey: jwk.d };
}

let ready = null;
/** Public and private VAPID keys (base64url). Made on first use, then read from the database. */
export function vapidKeys() {
  if (!ready) {
    ready = (async () => {
      let publicKey = await setting("vapid_public");
      let privateKey = await setting("vapid_private");
      if (!publicKey || !privateKey) {
        const made = makeVapidKeys();
        await query(
          `insert into app_settings (key, value) values ('vapid_public', $1), ('vapid_private', $2)
           on conflict (key) do nothing`,
          [made.publicKey, made.privateKey],
        );
        publicKey = await setting("vapid_public");
        privateKey = await setting("vapid_private");
      }
      return { publicKey, privateKey };
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

/** The Authorization header value for one push service (RFC 8292). */
export function vapidHeader(endpoint, keys, subject = "mailto:medical-room@shis.invalid") {
  const raw = unb64u(keys.publicKey);
  const key = crypto.createPrivateKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", d: keys.privateKey, x: b64u(raw.subarray(1, 33)), y: b64u(raw.subarray(33, 65)) },
  });
  const header = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const signature = crypto.sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${header}.${claims}.${b64u(signature)}, k=${keys.publicKey}`;
}

const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();

/** Encrypts one message for one browser (RFC 8291, aes128gcm). */
export function encryptPayload(text, p256dh, authSecret, salt = crypto.randomBytes(16), ephemeral = null) {
  const uaPublic = unb64u(p256dh);
  const auth = unb64u(authSecret);
  const ecdh = ephemeral ?? crypto.createECDH("prime256v1");
  if (!ephemeral) ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const prkKey = hmac(auth, shared);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic, Buffer.from([1])]);
  const ikm = hmac(prkKey, keyInfo);
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const sealed = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const head = Buffer.alloc(21);
  salt.copy(head, 0);
  head.writeUInt32BE(4096, 16);
  head.writeUInt8(asPublic.length, 20);
  return Buffer.concat([head, asPublic, sealed]);
}

export async function saveSubscription(studentId, subscription) {
  const endpoint = String(subscription?.endpoint || "");
  const p256dh = String(subscription?.keys?.p256dh || "");
  const auth = String(subscription?.keys?.auth || "");
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return false;
  await query(
    `insert into push_subscriptions (student_id, endpoint, p256dh, auth) values ($1, $2, $3, $4)
     on conflict (endpoint) do update set student_id = excluded.student_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [studentId, endpoint, p256dh, auth],
  );
  return true;
}

/** Sends to every phone a parent turned alerts on for. Returns how many phones took it. */
export async function pushToParent(studentId, payload) {
  const rows = await query(`select id, endpoint, p256dh, auth from push_subscriptions where student_id = $1`, [studentId]);
  if (!rows.rows.length) return 0;
  const keys = await vapidKeys();
  let sent = 0;
  for (const row of rows.rows) {
    try {
      const response = await fetch(row.endpoint, {
        method: "POST",
        headers: {
          Authorization: vapidHeader(row.endpoint, keys),
          "Content-Encoding": "aes128gcm",
          "Content-Type": "application/octet-stream",
          TTL: "3600",
          Urgency: "high",
        },
        body: encryptPayload(JSON.stringify(payload), row.p256dh, row.auth),
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 404 || response.status === 410) {
        await query(`delete from push_subscriptions where id = $1`, [row.id]).catch(() => undefined);
      } else if (response.ok) {
        sent += 1;
      } else {
        console.error("[shis] push refused", response.status);
      }
    } catch (error) {
      console.error("[shis] push", error?.message);
    }
  }
  return sent;
}
