// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Exception } from "./exception.js";


export class DisposedException extends Exception {
  public constructor(resourceName: string) {
    super(`The resource \`${resourceName}\` have already been disposed`, {
      code: "ER_INVALID_STATE",
      group: "RUNTIME",
    });
  }
}
