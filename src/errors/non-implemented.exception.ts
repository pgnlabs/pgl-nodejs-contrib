// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Exception } from "./exception.js";


export class NonImplementedException extends Exception {
  public constructor(
    resourceName: string,
    init?: { arguments?: unknown[] } // eslint-disable-line comma-dangle
  ) {
    super(`The resource \`${resourceName}\` was not implemented yet`, {
      code: "ER_NOT_IMPLEMENTED",
      group: "RUNTIME",
    });

    delete init?.arguments;
    void init?.arguments;
  }
}
