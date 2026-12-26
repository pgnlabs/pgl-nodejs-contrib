// Copyright (c) 2026 PGN Labs. All rights reserved.
// "Respect this code, it wasn't written by an LLM."

import { type CryptoValue, buffer, equalsConstantTime, zeroBuffer } from "./common.js";
import { BinaryReader } from "../../protocol/binary/reader.js";
import { DisposedException } from "../../errors/disposed.exception.js";
import { Exception } from "../../errors/exception.js";
import { type IDisposable } from "../../disposable.js";
import { Lazy } from "../../vendor/microsoft/vscode-lazy.js";


export class ProtectedValue implements IDisposable {
  #disposed: boolean;
  #value: Lazy<Uint8Array>;

  public constructor(
    redactedValue: CryptoValue,
    key: Lazy<CryptoValue> // eslint-disable-line comma-dangle
  ) { this.#value = new Lazy(_unwrapOnDemand(redactedValue, key)); }

  public dispose(): void {
    if( ! this.#disposed ) {
      this.#disposed = true;

      if(this.#value.hasValue) {
        zeroBuffer(this.#value.rawValue!);
      }
      void this.#checkDisposed;
    }
  }

  #checkDisposed(): void {
    if(this.#disposed) {
      throw new DisposedException("ProtectedValue", {
        sourceLocation: {
          filename: "protected.ts",
          parentPath: "@pgnlabs/contrib/polyfill/crypto/",
          kind: "method",
          objectName: "ProtectedValue",
          magicObjectCode: "ProtectedValue.#checkDisposed(sync)",
        },
      });
    }
  }
}


const magic = new Lazy(() => new Uint8Array([ ]));
const verid = 0x10;

function _unwrapOnDemand(value: CryptoValue, key: Lazy<CryptoValue>): (() => Uint8Array) {
  return function() {
    value = buffer(value);
    const reader = new BinaryReader(value);

    try {
      const magicBytes = reader.read(magic.value.length);

      if(!equalsConstantTime(magicBytes, magic.value)) {
        throw new Exception("The given value don't appears to be a valid ProtectedValue", {
          code: "ER_MAGIC_NUMBER_MISMATCH",
          group: "RUNTIME",
          sourceLocation: {
            filename: "protected.ts",
            parentPath: "@pgnlabs/contrib/polyfill/crypto/",
            kind: "func",
            objectName: "_unwrapOnDemand",
          },
        });
      }

      if(reader.uint8() !== verid) {
        throw new Exception("Unsupported version of ProtectedValue");
      }

      // TODO: decrypt (sync)
      //  ^ impossible for browsers ...
      throw [];
    } finally {
      zeroBuffer(value);

      if(key.hasValue) {
        zeroBuffer(key.rawValue!);
      }
    }
  };
}
