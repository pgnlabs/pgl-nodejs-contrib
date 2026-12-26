// Copyright (c) 2026 PGN Labs. All rights reserved.

import { type BinaryLike } from "node:crypto";
import { Exception } from "../../errors/exception.js";
import { fmtObj } from "../../common/util.js";


const tags = {
  base64:      "rb64",
  base64url:   "rbu64",
  ascii:       "rascii",
  utf8:        "ru8",
  "utf-8":     "ru8",
  "utf16le":   "ru16le",
  "utf-16le":  "ru16le",
  ucs2:        "rucs2",
  "ucs-2":     "rucs2",
  latin1:      "rl1",
  binary:      "rB",
  hex:         "rhx",
} as const;

export class BinaryTextWire {
  public static deserialize(text: string): Buffer {
    if(typeof text !== "string") {
      throw new Exception(`Expected a serialized text ${fmtObj("text", text)}`, {
        code: "ER_INVALID_TYPE",
        group: "VALIDATION",
        sourceLocation: {
          filename: "wire.ts",
          parentPath: "core/protocol/binary/",
          kind: "method",
          objectName: "BinaryTextWite",
          magicObjectCode: "BinaryTextWite.deserialize(sync)",
        },
      });
    }

    const tagIndex = text.indexOf(":");

    if(tagIndex < 0) {
      throw new Exception(`Expected a serialized text ${fmtObj("text", text)}`, {
        code: "ER_INVALID_TYPE",
        group: "VALIDATION",
        sourceLocation: {
          filename: "wire.ts",
          parentPath: "core/protocol/binary/",
          kind: "method",
          objectName: "BinaryTextWite",
          magicObjectCode: "BinaryTextWite.deserialize(sync)",
        },
      });
    }

    const [tag, value] = [
      text.slice(0, tagIndex),
      text.slice(tagIndex + 1),
    ];

    switch(tag) {
      case "rb64": {
        const bytes = Buffer.from(value, "base64");

        if(bytes.toString("base64") !== value) {
          throw new Exception("Invalid base-64 data", {
            code: "ER_INVALID_TYPE",
            group: "VALIDATION",
            sourceLocation: {
              filename: "wire.ts",
              parentPath: "core/protocol/binary/",
              kind: "method",
              objectName: "BinaryTextWite",
              magicObjectCode: "BinaryTextWite.deserialize(sync)",
            },
          });
        }

        return bytes;
      } break;

      default:
        throw new Exception(`Invalid serialized text tag "${tag}"`, {
          code: "ER_INVALID_TYPE",
          group: "VALIDATION",
          sourceLocation: {
            filename: "wire.ts",
            parentPath: "core/protocol/binary/",
            kind: "method",
            objectName: "BinaryTextWite",
            magicObjectCode: "BinaryTextWite.deserialize(sync)",
          },
        });
    }
  }

  public static serialize(data: Buffer, encoding?: keyof typeof tags): string {
    if(typeof encoding == "undefined" || encoding === null)
      return `${tags.base64}:${data.toString("base64")}`;

    if(!Object.prototype.hasOwnProperty.call(tags, encoding)) {
      throw new Exception();
    }

    return `${tags[encoding]}:${data.toString(encoding)}`;
  }

  public static asBuffer(data: BinaryLike, enc?: BufferEncoding): Buffer {
    if(typeof data === "string")
      return Buffer.from(data, enc);

    if(ArrayBuffer.isView(data))
      return Buffer.from(data.buffer, data.byteOffset, data.byteLength);

    return Buffer.isBuffer(data) ? data : Buffer.from(data);
  }
}
