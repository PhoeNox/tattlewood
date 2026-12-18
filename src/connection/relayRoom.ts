// SPDX-FileCopyrightText: 2026 Thomas Eggerling
// SPDX-License-Identifier: GPL-3.0-or-later

import { fromBase64Url, toBase64Url } from "./base64Url";

export interface RelayRoom {
  readonly tag: string;
  /** Opens only with the same sender, so that nobody can pass the sealed text off as their own. */
  readonly seal: (text: string, sender: string) => Promise<string>;
  readonly open: (sealed: string, sender: string) => Promise<string | undefined>;
}

const SECRET_BYTES = 16;
const TAG_BITS = 256;
const KEY_BITS = 256;
const IV_BYTES = 12;
const HKDF_SALT = "tattlewood relay room";
const TAG_INFO = "room tag";
const KEY_INFO = "message key";

export function createRoomSecret(): string {
  const secret = new Uint8Array(SECRET_BYTES);
  crypto.getRandomValues(secret);
  return toBase64Url(secret);
}

export async function openRelayRoom(roomSecret: string): Promise<RelayRoom> {
  const secretBytes = utf8(roomSecret);
  const material = await crypto.subtle.importKey(
    "raw", secretBytes, "HKDF", false, ["deriveBits", "deriveKey"],
  );
  const tagParams = hkdfParams(TAG_INFO);
  const tagBits = await crypto.subtle.deriveBits(tagParams, material, TAG_BITS);
  const tagBytes = new Uint8Array(tagBits);
  const tag = toBase64Url(tagBytes);
  const keyParams = hkdfParams(KEY_INFO);
  const aesParams: AesKeyGenParams = { name: "AES-GCM", length: KEY_BITS };
  const key = await crypto.subtle.deriveKey(
    keyParams, material, aesParams, false, ["encrypt", "decrypt"],
  );
  const seal = (text: string, sender: string) => sealText(key, text, sender);
  const open = (sealed: string, sender: string) => openSealed(key, sealed, sender);
  return { tag, seal, open };
}

async function sealText(key: CryptoKey, text: string, sender: string): Promise<string> {
  const iv = new Uint8Array(IV_BYTES);
  crypto.getRandomValues(iv);
  const params: AesGcmParams = { name: "AES-GCM", iv, additionalData: utf8(sender) };
  const plaintext = utf8(text);
  const ciphertext = await crypto.subtle.encrypt(params, key, plaintext);
  const cipherBytes = new Uint8Array(ciphertext);
  const sealed = new Uint8Array([...iv, ...cipherBytes]);
  return toBase64Url(sealed);
}

async function openSealed(
  key: CryptoKey, sealed: string, sender: string,
): Promise<string | undefined> {
  try {
    const bytes = fromBase64Url(sealed);
    const iv = bytes.slice(0, IV_BYTES);
    const params: AesGcmParams = { name: "AES-GCM", iv, additionalData: utf8(sender) };
    const ciphertext = bytes.slice(IV_BYTES);
    const plaintext = await crypto.subtle.decrypt(params, key, ciphertext);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    return decoder.decode(plaintext);
  } catch {
    return undefined;
  }
}

function hkdfParams(info: string): HkdfParams {
  return { name: "HKDF", hash: "SHA-256", salt: utf8(HKDF_SALT), info: utf8(info) };
}

function utf8(text: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(text);
}
