// Copyright (c) 2026 PGN Labs. All rights reserved.

// Some snippets of this file are inspired/copied
// from KeeWeb (licensed under MIT License).
// See the original here: https://github.com/keeweb/kdbxweb/blob/master/lib/crypto/crypto-engine.ts

// "Respect this code, it wasn't written by an LLM."

// maxRandomQuota is the max number of random bytes you can asks for from the cryptoEngine
// https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues

import { buffer, memref, zeroBuffer } from "./common.js";
import { DisposedException } from "../../errors/disposed.exception.js";
import { Exception } from "../../errors/exception.js";
import { type IDisposable } from "../../common/disposable.js";


const maxRandomQuota = 65536;


export abstract class AeadEngine implements IDisposable {
  public static create(): AeadEngine {
    if(
      typeof process !== "undefined" || 
      !globalThis.crypto?.subtle
    ) return new NodeAesGcm();

    return new SubtleAesGcm();
  }

  public abstract readonly acid: number;

  public abstract importKey(key: ArrayBuffer): Promise<void>;
  public abstract encrypt(data: ArrayBuffer, iv: ArrayBuffer, aad?: ArrayBuffer): Promise<ArrayBuffer>;
  public abstract decrypt(data: ArrayBuffer, iv: ArrayBuffer, aad?: ArrayBuffer): Promise<ArrayBuffer>;

  public abstract dispose(): void;
}

export const enum AeadCipher {
  AesGcm    =  0x10 << 0,
  ChaCha20  =  0x10 << 1,
}

// TODO: support multiple layers
export class SubtleAesGcm extends AeadEngine {
  #disposed: boolean;
  #key: CryptoKey | null;

  public constructor() {
    super();

    this.#key = null;
    this.#disposed = false;
  }

  public get acid(): number {
    return AeadCipher.AesGcm;
  }

  public get available(): boolean {
    return !this.#disposed;
  }

  public importKey(key: ArrayBuffer): Promise<void> {
    this.#checkDisposed();

    return globalThis.crypto.subtle.importKey(
      "raw",
      key,
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"] // eslint-disable-line comma-dangle
    ).then(key => {
      this.#key = key;
    });
  }

  public encrypt(data: ArrayBuffer, iv: ArrayBuffer, aad?: ArrayBuffer): Promise<ArrayBuffer> {
    this.#checkDisposed();

    return globalThis.crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: aad, tagLength: 16 },
      this.#getKey(),
      data);
  }

  public decrypt(data: ArrayBuffer, iv: ArrayBuffer, aad?: ArrayBuffer): Promise<ArrayBuffer> {
    this.#checkDisposed();

    return globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: aad, tagLength: 16 },
      this.#getKey(),
      data);
  }

  public dispose(): void {
    if( ! this.#disposed ) {
      this.#key = null;
      this.#disposed = true;
    }
  }

  #getKey(): CryptoKey {
    this.#checkDisposed();

    if(this.#key == null) {
      throw new Exception("Called either encrypt() or decrypt() without importing any key before", {
        code: "ER_INVALID_STATE",
        group: "RUNTIME",
      });
    }

    return this.#key;
  }

  #checkDisposed(): void {
    if(this.#disposed) {
      throw new DisposedException("SubtleAesGcm");
    }
  }
}

// TODO: support multiple layers
export class NodeAesGcm extends AeadEngine {
  #disposed: boolean;
  #key: ArrayBuffer | null;

  public constructor() {
    super();

    this.#key = null;
    this.#disposed = false;
  }

  public get acid(): number {
    return AeadCipher.AesGcm;
  }

  public get available(): boolean {
    return !this.#disposed;
  }

  public importKey(key: ArrayBuffer): Promise<void> {
    this.#checkDisposed();

    this.#key = key;
    return Promise.resolve();
  }

  public async encrypt(data: ArrayBuffer, iv: ArrayBuffer, aad?: ArrayBuffer): Promise<ArrayBuffer> {
    this.#checkDisposed();

    const c = await import("node:crypto");
    const cipher = c.createCipheriv("aes-256-gcm", this.#getKey(), iv, { authTagLength: 16 });

    if(aad) {
      cipher.setAAD(aad);
    }

    const finalCt = Buffer.concat([ cipher.update(buffer(data)), cipher.final() ]);
    const tag = cipher.getAuthTag();

    cipher.destroy();

    return memref(Buffer.concat([ finalCt, tag ]));
  }

  public async decrypt(data: ArrayBuffer, iv: ArrayBuffer, aad?: ArrayBuffer): Promise<ArrayBuffer> {
    this.#checkDisposed();

    const c = await import("node:crypto");
    const cipher = c.createDecipheriv("aes-256-gcm", this.#getKey(), iv, { authTagLength: 16 });

    if(aad) {
      cipher.setAAD(aad);
    }

    const d = buffer(data);

    cipher.setAuthTag(d.subarray(d.length - 16));

    const result = Buffer.concat([
      cipher.update(d.slice(0, d.length - 16)),
      cipher.final(),
    ]);
      

    cipher.destroy();

    return memref(result);
  }

  public dispose(): void {
    if( ! this.#disposed ) {
      this.#disposed = true;

      if(this.#key != null) {
        zeroBuffer(this.#key);
      }
    }
  }

  #getKey(): ArrayBuffer {
    this.#checkDisposed();

    if(this.#key == null) {
      throw new Exception("Called either encrypt() or decrypt() without importing any key before", {
        code: "ER_INVALID_STATE",
        group: "RUNTIME",
      });
    }

    return this.#key;
  }

  #checkDisposed(): void {
    if(this.#disposed) {
      throw new DisposedException("SubtleAead");
    }
  }
}


export async function random(length: number): Promise<Uint8Array> {
  if(
    typeof process !== "undefined" ||
    !globalThis.crypto?.subtle
  ) {
    try {
      const c = await import("node:crypto");
      return c.randomBytes(length);

      // eslint-disable-next-line no-empty
    } catch { }
  }

  return await Promise.resolve()
    .then(() => {
      const bytes = new Uint8Array(length);

      while(length > 0) {
        let segmentSize = length % maxRandomQuota;
        segmentSize = segmentSize > 0 ? segmentSize : maxRandomQuota;

        const segment = new Uint8Array(segmentSize);
        globalThis.crypto.getRandomValues(segment);

        length -= segmentSize;
        bytes.set(segment, length);
      }

      return bytes;
    });
}
