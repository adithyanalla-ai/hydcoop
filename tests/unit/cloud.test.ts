import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { azureRead, googleRead } from "@/lib/ocr/cloud";

// Stand-in responses. These check our handling of the documented shapes, NOT that either service works.
const file = { bytes: new Uint8Array([1, 2]), mime: "image/png" };

describe("hosted reader adapters (mocked services)", () => {
  it("azure: polls, maps lines and deletes the stored result", async () => {
    const calls: string[] = [];
    const env = { AZURE_DI_ENDPOINT: "https://x.example.com", AZURE_DI_KEY: "k" } as unknown as NodeJS.ProcessEnv;
    const send = (async (url: URL, init?: RequestInit) => {
      calls.push(init?.method ?? "GET");
      if (init?.method === "POST") return new Response(null, { status: 202, headers: { "operation-location": "https://x.example.com/r/1" } });
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      return Response.json({ status: "succeeded", analyzeResult: { pages: [{ pageNumber: 1, width: 100, height: 200, lines: [{ content: "Name: A", polygon: [10, 20, 50, 20, 50, 30, 10, 30], spans: [{ offset: 0, length: 7 }] }], words: [{ confidence: 0.99, span: { offset: 0, length: 5 } }, { confidence: 0.4, span: { offset: 6, length: 1 } }] }] } });
    }) as typeof fetch;
    const [line] = await azureRead(file, 3, env, send, 0);
    expect(line).toMatchObject({ text: "Name: A", confidence: 40, page: 3, box: [0.1, 0.1, 0.4, expect.closeTo(0.05)] });
    expect(calls).toEqual(["POST", "GET", "DELETE"]);
  });
  it("azure: never sends the key to another host", async () => {
    const env = { AZURE_DI_ENDPOINT: "https://x.example.com", AZURE_DI_KEY: "k" } as unknown as NodeJS.ProcessEnv;
    const send = (async () => new Response(null, { status: 202, headers: { "operation-location": "https://elsewhere.example.net/r" } })) as typeof fetch;
    await expect(azureRead(file, 1, env, send, 0)).rejects.toThrow(/unexpected/);
  });
  it("google: signs in and reads text by its position in the document", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const env = { GOOGLE_DOCAI_PROCESSOR: "projects/p/locations/asia-south1/processors/abc", GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: "a@b.c", private_key: privateKey }) } as unknown as NodeJS.ProcessEnv;
    const urls: string[] = [];
    const send = (async (url: string) => {
      urls.push(String(url));
      if (String(url).includes("oauth2")) return Response.json({ access_token: "t" });
      return Response.json({ document: { text: "Total 500\n", pages: [{ lines: [{ layout: { confidence: 0.9, textAnchor: { textSegments: [{ endIndex: "10" }] } } }] }] } });
    }) as typeof fetch;
    expect(await googleRead(file, 1, env, send)).toEqual([{ text: "Total 500", confidence: 90, page: 1, box: undefined }]);
    expect(urls[1]).toBe("https://asia-south1-documentai.googleapis.com/v1/projects/p/locations/asia-south1/processors/abc:process");
  });
});
