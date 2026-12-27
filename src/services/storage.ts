import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { getRandomBytes } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { gcm } from "@noble/ciphers/aes";
import {
  bytesToHex,
  hexToBytes,
  bytesToUtf8,
  utf8ToBytes,
} from "@noble/ciphers/utils";

const keyName = "tasakara.local.v1";
let deviceKey: Promise<Uint8Array> | undefined;
async function loadKey() {
  const saved = await SecureStore.getItemAsync(keyName);
  if (saved) return hexToBytes(saved);
  const key = getRandomBytes(32);
  await SecureStore.setItemAsync(keyName, bytesToHex(key));
  return key;
}
function key() {
  return (deviceKey ??= loadKey().catch((error) => {
    deviceKey = undefined;
    throw error;
  }));
}
// Android reads each AsyncStorage row through a bounded SQLite cursor window.
// Publish the encrypted chunks and their count together, in a single multiSet.
const chunkSize = 384 * 1024;
function partNames(path: string, header: string | null) {
  if (!header?.startsWith("parts:")) return [];
  const count = Number(header.slice(6));
  if (!Number.isInteger(count) || count < 1 || count > 512)
    throw Error("Invalid local snapshot");
  return Array.from({ length: count }, (_, i) => path + "/part/" + i);
}
export async function readPrivate(path: string) {
  const raw = await AsyncStorage.getItem(path);
  if (!raw || Platform.OS === "web") return raw;
  const names = partNames(path, raw);
  const encoded = names.length
    ? (await AsyncStorage.multiGet(names)).map(([, part]) => part).join("")
    : raw;
  const bytes = hexToBytes(encoded);
  return bytesToUtf8(
    gcm(await key(), bytes.slice(0, 12), utf8ToBytes(path)).decrypt(
      bytes.slice(12),
    ),
  );
}
export async function writePrivate(path: string, value: string) {
  if (Platform.OS === "web") return AsyncStorage.setItem(path, value);
  const nonce = getRandomBytes(12);
  const data = gcm(await key(), nonce, utf8ToBytes(path)).encrypt(
    utf8ToBytes(value),
  );
  const encoded = bytesToHex(nonce) + bytesToHex(data);
  const previous = partNames(path, await AsyncStorage.getItem(path));
  const count =
    encoded.length > chunkSize ? Math.ceil(encoded.length / chunkSize) : 0;
  if (count) {
    const parts: [string, string][] = Array.from({ length: count }, (_, i) => [
      path + "/part/" + i,
      encoded.slice(i * chunkSize, (i + 1) * chunkSize),
    ]);
    await AsyncStorage.multiSet([...parts, [path, "parts:" + count]]);
  } else await AsyncStorage.setItem(path, encoded);
  if (previous.length > count)
    await AsyncStorage.multiRemove(previous.slice(count)).catch(() => {});
}
export async function removePrivate(path: string) {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove([
    path,
    ...keys.filter((k) => k.startsWith(path + "/part/")),
  ]);
}

// Firebase's native persistence adapter serializes credentials as JSON.
// Preserve the SDK's storage key so upgrading replaces the old plaintext row.
// Serialize migration and sign-out to prevent a late read restoring a session.
let authWrites = Promise.resolve();
function orderedAuth<T>(action: () => Promise<T>) {
  const pending = authWrites.then(action);
  authWrites = pending.then(
    () => undefined,
    () => undefined,
  );
  return pending;
}
export const nativeAuthStorage = {
  getItem(path: string) {
    return orderedAuth(async () => {
      const raw = await AsyncStorage.getItem(path);
      if (raw === null) return null;
      if (raw.startsWith("{") && path.startsWith("firebase:authUser:")) {
        const decoded: unknown = JSON.parse(raw);
        if (
          !decoded ||
          typeof decoded !== "object" ||
          !("uid" in decoded) ||
          typeof decoded.uid !== "string" ||
          !decoded.uid
        )
          throw Error("Invalid session");
        await writePrivate(path, raw);
        return raw;
      }
      return readPrivate(path);
    });
  },
  setItem(path: string, value: string) {
    return orderedAuth(() => writePrivate(path, value));
  },
  removeItem(path: string) {
    return orderedAuth(() => removePrivate(path));
  },
};
