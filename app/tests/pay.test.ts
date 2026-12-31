import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { loadSponsor, memoIx, requestOrigin } from "../lib/pay";
import { MEMO_PROGRAM_ID } from "../lib/solana";

describe("Solana Pay request and instruction helpers", () => {
  it("resolves requestOrigin from APP_URL, forwarded headers, and localhost defaults", () => {
    const prevAppUrl = process.env.APP_URL;
    try {
      process.env.APP_URL = "https://oja.example.com/";
      const reqWithEnv = new Request("http://localhost:3000/api/pay", {
        headers: { host: "localhost:3000" },
      });
      assert.equal(requestOrigin(reqWithEnv), "https://oja.example.com");

      delete process.env.APP_URL;
      const localReq = new Request("http://localhost:3000/api/pay", {
        headers: { host: "localhost:3000" },
      });
      assert.equal(requestOrigin(localReq), "http://localhost:3000");

      const proxiedReq = new Request("http://internal/api/pay", {
        headers: {
          "x-forwarded-host": "oja.vercel.app",
          "x-forwarded-proto": "https",
        },
      });
      assert.equal(requestOrigin(proxiedReq), "https://oja.vercel.app");
    } finally {
      if (prevAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = prevAppUrl;
    }
  });

  it("builds a UTF-8 Solana Memo instruction with zero account keys", () => {
    const note = "Òjà invoice #42 — ₦15,000";
    const ix = memoIx(note);

    assert.equal(ix.programId.toBase58(), MEMO_PROGRAM_ID.toBase58());
    assert.equal(ix.keys.length, 0);
    assert.equal(ix.data.toString("utf8"), note);
  });

  it("loads sponsor keypair from JSON array, base58 string, or returns null when unset", () => {
    const prevSponsor = process.env.SPONSOR_SECRET_KEY;
    try {
      delete process.env.SPONSOR_SECRET_KEY;
      assert.equal(loadSponsor(), null);

      process.env.SPONSOR_SECRET_KEY = "   ";
      assert.equal(loadSponsor(), null);

      const expected = Keypair.generate();

      process.env.SPONSOR_SECRET_KEY = JSON.stringify(Array.from(expected.secretKey));
      assert.equal(loadSponsor()?.publicKey.toBase58(), expected.publicKey.toBase58());

      process.env.SPONSOR_SECRET_KEY = bs58.encode(expected.secretKey);
      assert.equal(loadSponsor()?.publicKey.toBase58(), expected.publicKey.toBase58());
    } finally {
      if (prevSponsor === undefined) delete process.env.SPONSOR_SECRET_KEY;
      else process.env.SPONSOR_SECRET_KEY = prevSponsor;
    }
  });
});
