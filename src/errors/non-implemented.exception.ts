// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Exception, type ExceptionInitOptions } from "./exception.js";


export class NonImplementedException extends Exception {
  public constructor(
    resourceName: string,
    init?: Pick<ExceptionInitOptions, "sourceLocation"> & { arguments?: unknown[] } // eslint-disable-line comma-dangle
  ) {
    super(`The resource \`${resourceName}\` was not implemented yet`, {
      code: "ER_NOT_IMPLEMENTED",
      group: "RUNTIME",
      sourceLocation: init?.sourceLocation,
    });

    delete init?.arguments;
    void init?.arguments;
  }
}
