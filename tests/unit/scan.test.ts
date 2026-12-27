import { createServer, type Server } from "node:net";
import { deflateSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { clamScan, screen, structural } from "@/lib/scan";

const bytes = (s: string) => new Uint8Array(Buffer.from(s, "latin1"));
const pdf = (body: string) => bytes(`%PDF-1.7\n${body}\n%%EOF`);
const objStm = (inner: string) => new Uint8Array(Buffer.concat([Buffer.from("%PDF-1.7\n1 0 obj << /Type /ObjStm /Filter /FlateDecode >>\nstream\n"), deflateSync(inner), Buffer.from("\nendstream\n%%EOF")]));
const jpeg = (tail = "") => bytes(`\xff\xd8\xff\xe0pixels\xff\xd9${tail}`);

describe("structural screening", () => {
  it("accepts ordinary scans", () => {
    expect(structural(pdf("<< /Type /Page /OpenAction [3 0 R /Fit] >>"), "application/pdf")).toBeNull();
    expect(structural(objStm("<< /Type /Page >>"), "application/pdf")).toBeNull();
    expect(structural(jpeg(), "image/jpeg")).toBeNull();
    expect(structural(jpeg("camera maker data"), "image/jpeg")).toBeNull();
  });
  it("refuses active or hidden content in a PDF", () => {
    for (const body of ["<< /S /JavaScript >>", "<< /S /J#61vaScript >>", "<< /AA << >> >>", "<< /S /Launch >>", "<< /EmbeddedFiles 2 0 R >>", "trailer << /Encrypt 5 0 R >>"])
      expect(structural(pdf(body), "application/pdf"), body).not.toBeNull();
    expect(structural(objStm("<< /S /JavaScript >>"), "application/pdf")).not.toBeNull();
  });
  it("refuses a second file or code inside an image", () => {
    expect(structural(jpeg("PK\x03\x04payload"), "image/jpeg")).not.toBeNull();
    expect(structural(jpeg("MZ\x90\x00"), "image/jpeg")).not.toBeNull();
    expect(structural(jpeg("<script>alert(1)</script>"), "image/jpeg")).not.toBeNull();
  });
  it("recognises the antivirus test signature", () => {
    expect(structural(jpeg("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"), "image/jpeg")).toContain("test signature");
  });
});

// A stand-in that speaks ClamAV's protocol. It proves the client, not ClamAV's detection.
const servers: Server[] = [];
const daemon = (reply: string) => new Promise<number>((resolve) => {
  const server = createServer((socket) => {
    const got: Buffer[] = [];
    socket.on("data", (d) => { got.push(d as Buffer); if (Buffer.concat(got).subarray(-4).equals(Buffer.alloc(4))) socket.end(reply); });
  }).listen(0, () => resolve((server.address() as { port: number }).port));
  servers.push(server);
});
afterAll(() => servers.forEach((s) => s.close()));

describe("scanner daemon", () => {
  it("passes a clean file, refuses a detection and fails closed", async () => {
    const clean = await daemon("stream: OK\0"), bad = await daemon("stream: Test.Signature FOUND\0"), odd = await daemon("ERROR\0");
    expect(await clamScan(jpeg(), "127.0.0.1", clean)).toEqual({ found: null });
    expect(await screen(jpeg(), "image/jpeg", { CLAMAV_HOST: "127.0.0.1", CLAMAV_PORT: String(bad) })).toMatchObject({ clean: false, quarantine: true });
    expect(await screen(jpeg(), "image/jpeg", { CLAMAV_HOST: "127.0.0.1", CLAMAV_PORT: String(odd) })).toMatchObject({ clean: false, quarantine: false });
    expect(await screen(jpeg(), "image/jpeg", { CLAMAV_HOST: "127.0.0.1", CLAMAV_PORT: "1" })).toMatchObject({ clean: false, quarantine: false });
    expect(await screen(jpeg(), "image/jpeg", {})).toEqual({ clean: true });
  });
});
