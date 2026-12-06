// Copyright (c) 2026 PGN Labs. All rights reserved.

import ipaddr from "ipaddr.js";

export const IPv4 = ipaddr.IPv4;
export const IPv6 = ipaddr.IPv6;
export const isValid = ipaddr.isValid;
export const isValidCIDR = ipaddr.isValidCIDR;
export const parse = ipaddr.parse;
export const parseCIDR = ipaddr.parseCIDR;
export const subnetMatch = ipaddr.subnetMatch;


export function getNetworkPrefix(ip: string): string {
  const addr = ipaddr.process(ip);

  const prefixLen = addr.kind() === "ipv4" ? 24 : 56;
  const bytes = addr.toByteArray();

  const maskedBytes = bytes.map((byte, i) => {
    const remaining = prefixLen - i * 8;

    if(remaining >= 8)
      return byte;

    if(remaining <= 0)
      return 0;

    return byte & (0xFF << (8 - remaining));
  });

  return `${ipaddr.fromByteArray(maskedBytes).toString()}/${prefixLen}`;
}
