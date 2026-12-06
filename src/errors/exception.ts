// Copyright (c) 2026 PGN Labs. All rights reserved.

import { ERROR_CODE, Errno } from "./codes.js";
import { ERROR_GROUP, type IErrorLocationInfo } from "./common.js";


export type ExceptionInitOptions = {
  group?: keyof typeof ERROR_GROUP;
  code?: number | keyof typeof ERROR_CODE;
  sourceLocation?: IErrorLocationInfo;
};

export class Exception extends Error {
  public readonly errno: Errno;
  public override readonly name: string;
  public override readonly message: string;

  public constructor(message?: string, init?: ExceptionInitOptions) {
    super(message);
    Error.captureStackTrace(this);

    this.name = "Exception";
    this.message = message ?? "";
    this.errno = new Errno(init?.code ?? "ER_UNKNOWN");

    Object.setPrototypeOf(this, new.target.prototype);
  }
}
