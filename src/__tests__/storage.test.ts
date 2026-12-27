import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  nativeAuthStorage,
  readPrivate,
  writePrivate,
  removePrivate,
} from "../services/storage";
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);
jest.mock("expo-crypto", () => ({
  getRandomBytes: (n: number) =>
    new Uint8Array(jest.requireActual("crypto").randomBytes(n)),
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => {},
}));
beforeAll(() => {
  const { TextEncoder, TextDecoder } = jest.requireActual("node:util");
  Object.assign(global, { TextEncoder, TextDecoder });
});
it("round trips an encrypted large account cache across chunk boundaries", async () => {
  const value = JSON.stringify({
    tasks: Array.from({ length: 5000 }, (_, id) => ({
      id,
      title: "Study notes for tomorrow",
      completed: false,
    })),
  });
  await writePrivate("user-A", value);
  expect(await AsyncStorage.getItem("user-A")).toMatch(/^parts:/);
  expect(await readPrivate("user-A")).toBe(value);
  await writePrivate("user-A", "private");
  expect(await AsyncStorage.getItem("user-A")).not.toContain("private");
  expect(await readPrivate("user-A")).toBe("private");
  expect(await AsyncStorage.getItem("user-A/part/0")).toBeNull();
  await removePrivate("user-A");
  expect(await readPrivate("user-A")).toBeNull();
});
it("does not return another user’s encrypted data", async () => {
  await writePrivate("user-A", "private data");
  await AsyncStorage.setItem("user-B", (await AsyncStorage.getItem("user-A"))!);
  await expect(readPrivate("user-B")).rejects.toThrow();
});

it("encrypts native Firebase sessions and migrates a legacy JSON record in place", async () => {
  const path = "firebase:authUser:demo:[DEFAULT]";
  const value = JSON.stringify({ uid: "test-user", refreshToken: "test-only" });
  await AsyncStorage.setItem(path, value);
  expect(await nativeAuthStorage.getItem(path)).toBe(value);
  expect(await AsyncStorage.getItem(path)).not.toContain("test-only");
  expect(await nativeAuthStorage.getItem(path)).toBe(value);
  await nativeAuthStorage.setItem(path, "new-session");
  expect(await AsyncStorage.getItem(path)).not.toContain("new-session");
  expect(await nativeAuthStorage.getItem(path)).toBe("new-session");
  await nativeAuthStorage.removeItem(path);
  expect(await nativeAuthStorage.getItem(path)).toBeNull();
});
it("does not restore a legacy credential after a concurrent logout", async () => {
  const path = "firebase:authUser:demo:[DEFAULT]";
  await AsyncStorage.setItem(path, JSON.stringify({ uid: "old-session" }));
  await Promise.all([
    nativeAuthStorage.getItem(path),
    nativeAuthStorage.removeItem(path),
  ]);
  expect(await AsyncStorage.getItem(path)).toBeNull();
});
