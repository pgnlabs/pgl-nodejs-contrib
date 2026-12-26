// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Exception, type ExceptionInitOptions } from "./exception.js";


export class DisposedException extends Exception {
  public constructor(
    resourceName: string,
    init?: Pick<ExceptionInitOptions, "sourceLocation"> // eslint-disable-line comma-dangle
  ) {
    super(`The resource \`${resourceName}\` have already been disposed`, {
      code: "ER_INVALID_STATE",
      group: "RUNTIME",
      sourceLocation: init?.sourceLocation,
    });
  }
}
