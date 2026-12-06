// Copyright (c) 2026 PGN Labs. All rights reserved.

import path from "node:path";


export enum ERROR_GROUP {
  RUNTIME = "RUNTIME",
  VALIDATION = "VALIDATION",
}

export interface IErrorLocationInfo {
  parentPath: string;
  filename: string;
  kind: "constructor" | "method" | "func";
  objectName: string;
  magicObjectCode?: string;
}


export function createLocationPaths(relPath: string): Pick<IErrorLocationInfo, "filename" | "parentPath"> {
  return {
    filename: path.basename(relPath),
    parentPath: path.dirname(relPath),
  };  
}

export function createLocationObj(
  kind: IErrorLocationInfo["kind"],
  objCode: string // eslint-disable-line comma-dangle
): Omit<IErrorLocationInfo, "filename" | "parentPath"> {
  const objectName = kind.split(".")[0].trim();

  return {
    kind,
    objectName,
    magicObjectCode: objCode,
  };
}
