// APK Signature Scheme v2. Las operaciones RSA y SHA-256 usan Web Crypto.
// https://source.android.com/docs/security/features/apksigning/v2
const apkText = new TextEncoder();
const noBytes = new Uint8Array();

function combineBytes(...parts) {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.byteLength;
  }
  return result;
}

function apkInteger(value, size = 4) {
  const data = new Uint8Array(size);
  const view = new DataView(data.buffer);
  if (size === 4) view.setUint32(0, value, true);
  else view.setBigUint64(0, BigInt(value), true);
  return data;
}

function apkLength(data) { return combineBytes(apkInteger(data.byteLength), data); }

function der(tag, ...parts) {
  const data = combineBytes(...parts);
  let length = Uint8Array.of(data.length);
  if (data.length >= 128) {
    const octets = [];
    for (let remaining = data.length; remaining; remaining >>>= 8) octets.unshift(remaining & 255);
    length = Uint8Array.of(0x80 | octets.length, ...octets);
  }
  return combineBytes(Uint8Array.of(tag), length, data);
}

async function makeSigningIdentity() {
  const keys = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048,
    publicExponent: Uint8Array.of(1, 0, 1), hash: "SHA-256"
  }, false, ["sign", "verify"]);
  const publicKey = new Uint8Array(await crypto.subtle.exportKey("spki", keys.publicKey));
  const name = der(0x30, der(0x31, der(0x30,
    der(0x06, Uint8Array.of(0x55, 0x04, 0x03)),
    der(0x0c, apkText.encode("Calendario de Adviento"))
  )));
  const algorithm = der(0x30,
    der(0x06, Uint8Array.of(0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b)),
    der(0x05)
  );
  const serial = crypto.getRandomValues(new Uint8Array(16));
  serial[0] = (serial[0] & 0x7f) || 1;
  const validity = der(0x30,
    der(0x17, apkText.encode("250101000000Z")),
    der(0x18, apkText.encode("21000101000000Z"))
  );
  const certificateInfo = der(0x30, der(0x02, serial), algorithm, name, validity, name, publicKey);
  const stamp = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", keys.privateKey, certificateInfo));
  const certificate = der(0x30, certificateInfo, algorithm, der(0x03, Uint8Array.of(0), stamp));
  return { privateKey: keys.privateKey, publicKey, certificate };
}

let sessionIdentity;
async function signingIdentity(database) {
  if (sessionIdentity) return sessionIdentity;
  const key = "firma-android";
  if (database) {
    const saved = await draftOperation(database, "readonly", undefined, key).catch(() => null);
    if (saved) return (sessionIdentity = saved);
  }
  const signer = await makeSigningIdentity();
  if (database) {
    // Una transacción resuelve la primera creación si hay dos pestañas abiertas.
    try {
      const chosen = await new Promise((resolve, reject) => {
        const tx = database.transaction("personalizacion", "readwrite");
        const store = tx.objectStore("personalizacion");
        const read = store.get(key);
        let identity;
        read.onsuccess = () => {
          identity = read.result || signer;
          if (!read.result) store.add(identity, key);
        };
        tx.oncomplete = () => resolve(identity);
        tx.onabort = () => reject(tx.error);
      });
      return (sessionIdentity = chosen);
    } catch {}
  }
  return (sessionIdentity = signer);
}

async function androidContentDigest(sections) {
  const chunkSize = 1 << 20;
  const digests = [];
  for (const section of sections) {
    for (let offset = 0; offset < section.size; offset += chunkSize) {
      const bytes = new Uint8Array(await section.slice(offset, offset + chunkSize).arrayBuffer());
      const input = combineBytes(Uint8Array.of(0xa5), apkInteger(bytes.length), bytes);
      digests.push(new Uint8Array(await crypto.subtle.digest("SHA-256", input)));
    }
  }
  const input = combineBytes(Uint8Array.of(0x5a), apkInteger(digests.length), ...digests);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", input));
}

async function signedAndroidApk(unsigned, identity) {
  const end = new Uint8Array(await unsigned.slice(-22).arrayBuffer());
  const view = new DataView(end.buffer);
  if (view.getUint32(0, true) !== 0x06054b50) throw Error("No se pudo preparar el paquete Android.");
  const centralOffset = view.getUint32(16, true);
  const entries = unsigned.slice(0, centralOffset);
  const central = unsigned.slice(centralOffset, -22);
  // Se firma el EOCD con el desplazamiento original, antes de insertar la firma.
  const digest = await androidContentDigest([entries, central, new Blob([end])]);
  const algorithm = apkInteger(0x0103);
  const record = value => apkLength(combineBytes(algorithm, apkLength(value)));
  const signedData = combineBytes(apkLength(record(digest)),
    apkLength(apkLength(identity.certificate)), apkLength(noBytes));
  const stamp = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", identity.privateKey, signedData));
  const signer = combineBytes(apkLength(signedData), apkLength(record(stamp)), apkLength(identity.publicKey));
  const pair = combineBytes(apkInteger(0x7109871a), apkLength(apkLength(signer)));
  const size = apkInteger(pair.length + 32, 8);
  const signingBlock = combineBytes(size, apkInteger(pair.length, 8), pair, size, apkText.encode("APK Sig Block 42"));
  view.setUint32(16, centralOffset + signingBlock.length, true);
  return new Blob([entries, signingBlock, central, end], {type: "application/vnd.android.package-archive"});
}

function decodeKitBytes(base64) {
  return Uint8Array.from(atob(base64), character => character.charCodeAt(0));
}

async function buildCalendarApk(draft, database) {
  if (!globalThis.crypto?.subtle) throw Error("Abre este archivo con una versión reciente de Chrome o Edge para generar el APK.");
  const files = Object.entries(KIT_ANDROID_FILES).map(([name, base64]) => [name, decodeKitBytes(base64)]);
  const calendar = await buildGiftFiles(draft);
  for (const [name, payload] of calendar) files.push(["assets/calendar/" + name, payload]);
  const identity = await signingIdentity(database);
  return signedAndroidApk(zipFiles(files, true), identity);
}
