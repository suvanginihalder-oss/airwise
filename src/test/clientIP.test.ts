import { describe, expect, it } from "vitest";
import type { VercelRequest } from "@vercel/node";
import { getClientIp } from "../lib/clientIp.js";

function makeReq(
  headers: Record<string, string | string[] | undefined>,
  remoteAddress?: string,
): VercelRequest {
  return {
    headers,
    socket: { remoteAddress },
  } as unknown as VercelRequest;
}

describe("getClientIp (src/lib/clientIp.ts)", () => {
  it("extracts and trims the first IP from a comma-separated x-forwarded-for header", () => {
    const req = makeReq({ "x-forwarded-for": " 203.0.113.5 , 10.0.0.1" });
    expect(getClientIp(req)).toBe("203.0.113.5");
  });

  it("uses the first element when x-forwarded-for is an array", () => {
    const req = makeReq({ "x-forwarded-for": ["198.51.100.7, 10.0.0.2", "10.0.0.3"] });
    expect(getClientIp(req)).toBe("198.51.100.7");
  });

  it("falls back to socket.remoteAddress when x-forwarded-for is missing or blank", () => {
    expect(getClientIp(makeReq({}, "192.168.1.25"))).toBe("192.168.1.25");
    expect(getClientIp(makeReq({ "x-forwarded-for": "   " }, "192.168.1.30"))).toBe(
      "192.168.1.30",
    );
  });

  it("falls back to 127.0.0.1 when neither header nor socket address is present", () => {
    expect(getClientIp(makeReq({}))).toBe("127.0.0.1");
  });
});