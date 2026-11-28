import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGet = vi.fn();

vi.mock("node:https", () => ({
  default: { get: mockGet },
}));

const { httpsGetJson } = await import("../lib/httpsGet.js");

function createMockRequest() {
  const req = new EventEmitter() as EventEmitter & {
    setTimeout: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  };
  req.setTimeout = vi.fn();
  req.destroy = vi.fn((err?: Error) => {
    if (err) req.emit("error", err);
  });
  return req;
}

function createMockResponse(statusCode?: number) {
  const res = new EventEmitter() as EventEmitter & {
    statusCode?: number;
    resume: ReturnType<typeof vi.fn>;
    setEncoding: ReturnType<typeof vi.fn>;
  };
  res.statusCode = statusCode;
  res.resume = vi.fn();
  res.setEncoding = vi.fn();
  return res;
}

describe("httpsGetJson (src/lib/httpsGet.ts)", () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it("resolves parsed JSON on 200 OK with chunked response", async () => {
    mockGet.mockImplementation((_url, _opts, cb) => {
      const req = createMockRequest();
      const res = createMockResponse(200);
      queueMicrotask(() => {
        cb(res);
        res.emit("data", '{"city":');
        res.emit("data", '"Delhi"}');
        res.emit("end");
      });
      return req;
    });

    const data = await httpsGetJson<{ city: string }>("https://example.com/aqi");
    expect(data).toEqual({ city: "Delhi" });
  });

  it("rejects and drains response on non-2xx status codes", async () => {
    const res = createMockResponse(503);
    mockGet.mockImplementation((_url, _opts, cb) => {
      const req = createMockRequest();
      queueMicrotask(() => cb(res));
      return req;
    });

    await expect(httpsGetJson("https://example.com/fail")).rejects.toThrow(
      "HTTPS GET failed with status code 503",
    );
    expect(res.resume).toHaveBeenCalledTimes(1);
  });

  it("rejects when response body is invalid JSON", async () => {
    mockGet.mockImplementation((_url, _opts, cb) => {
      const req = createMockRequest();
      const res = createMockResponse(200);
      queueMicrotask(() => {
        cb(res);
        res.emit("data", "{not-json");
        res.emit("end");
      });
      return req;
    });

    await expect(httpsGetJson("https://example.com/bad-json")).rejects.toThrow(
      "Failed to parse JSON response:",
    );
  });

  it("rejects on request error and destroys request on timeout", async () => {
    mockGet.mockImplementation(() => {
      const req = createMockRequest();
      req.setTimeout.mockImplementation((_ms: number, onTimeout: () => void) => {
        queueMicrotask(onTimeout);
      });
      return req;
    });

    await expect(httpsGetJson("https://example.com/slow")).rejects.toThrow(
      "HTTPS GET timed out for https://example.com/slow",
    );
  });
});