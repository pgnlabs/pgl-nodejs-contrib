// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Assert } from "../common/assertion.js";

export enum ERROR_CODE {
  ER_UNKNOWN = 2,
  ER_MISSING_VALUE = 3,
  ER_INVALID_TYPE = 4,
  ER_INVALID_VALUE = 5,
  ER_INVALID_ARGUMENT = 6,
  ER_INVALID_STATE = 7,
  ER_OP_NOT_ALLOWED = 8,
  ER_DATABASE_INCONSISTENT = 9,
  ER_NOT_IMPLEMENTED = 10,
  ER_OUT_OF_BOUNDS = 11,
  ER_CIRCULAR_REF = 12,
  ER_MISSING_ARGUMENT = 13,
  ER_SYNTAX = 14,
  ER_MAGIC_NUMBER_MISMATCH = 15,
  ER_CANCELLED = 16,
  ER_RANGE = 17,
}

export class Errno {
  public readonly code: number;

  public constructor(code: keyof typeof ERROR_CODE | number) {
    if(typeof code === "number") {
      Assert.unsigned(code, 32, false);
      this.code = code;
    } else if(Object.prototype.hasOwnProperty.call(ERROR_CODE, code)) {
      this.code = -ERROR_CODE[code];
    } else {
      throw new Error("[Errno] Errno can only be either a positibe integer or a known string");
    }
  }

  public isInternal(): boolean {
    return this.code < 0;
  }

  public is(other: number | keyof typeof ERROR_CODE): boolean {
    if(typeof other === "number")
      return other === this.code;

    if(!Object.prototype.hasOwnProperty.call(ERROR_CODE, other))
      return false;

    return -ERROR_CODE[other] === this.code;
  }
}
