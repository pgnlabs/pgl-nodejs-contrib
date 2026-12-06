// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Exception } from "./exception.js";


export class HttpException extends Exception {
  public readonly statusCode: number;
}
