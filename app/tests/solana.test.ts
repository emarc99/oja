import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BN } from "@anchor-lang/core";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  PROGRAM_ID,
  USDC_DECIMALS,
  USDC_MINT,
  advancePda,
  advanceStatus,
  ata,
  explorerAddress,
  explorerTx,
  fromBase,
  hexToBytes,
  merchantPda,
  naira,
  receiptPda,
  short,
  toBase,
  usd,
} from "../lib/solana";

describe("Solana PDA derivation and helpers", () => {
  it("derives deterministic merchant, receipt, and advance PDAs matching on-chain seeds", () => {
    const owner = Keypair.generate().publicKey;
    const merchant = merchantPda(owner);

    const [expectedMerchant] = PublicKey.findProgramAddressSync(
      [Buffer.from("merchant"), owner.toBuffer()],
      PROGRAM_ID,
    );
    assert.equal(merchant.toBase58(), expectedMerchant.toBase58());
    assert.equal(PublicKey.isOnCurve(merchant.toBytes()), false);

    const invA = hexToBytes("00112233445566778899aabbccddeeff");
    const invB = hexToBytes("ffeeddccbbaa99887766554433221100");
    assert.equal(invA.length, 16);
    assert.notEqual(
      receiptPda(merchant, invA).toBase58(),
      receiptPda(merchant, invB).toBase58(),
    );

    const adv0 = advancePda(merchant, 0);
    const adv1 = advancePda(merchant, 1);
    assert.notEqual(adv0.toBase58(), adv1.toBase58());

    const seed1 = Buffer.alloc(4);
    seed1.writeUInt32LE(1);
    const [expectedAdv1] = PublicKey.findProgramAddressSync(
      [Buffer.from("advance"), merchant.toBuffer(), seed1],
      PROGRAM_ID,
    );
    assert.equal(adv1.toBase58(), expectedAdv1.toBase58());
  });

  it("derives deterministic associated token accounts for default and custom mints", () => {
    const owner = Keypair.generate().publicKey;
    const customMint = Keypair.generate().publicKey;

    const usdcAtaA = ata(owner);
    const usdcAtaB = ata(owner, USDC_MINT);
    const customAta = ata(owner, customMint);

    assert.equal(usdcAtaA.toBase58(), usdcAtaB.toBase58());
    assert.notEqual(usdcAtaA.toBase58(), customAta.toBase58());
  });

  it("converts and formats USDC base units and Naira amounts accurately", () => {
    assert.equal(USDC_DECIMALS, 6);
    assert.equal(toBase(12.345678), 12_345_678);
    assert.equal(toBase(0.01), 10_000);

    assert.equal(fromBase(12_500_000), 12.5);
    assert.equal(fromBase(BigInt(25_000_000)), 25);
    assert.equal(fromBase(new BN(1_250_000)), 1.25);

    assert.equal(usd(1_234_500_000), "1,234.50");
    assert.equal(naira(15499.6), "₦15,500");
  });

  it("parses hex bytes, formats short keys, explorer links, and advance status variants", () => {
    assert.deepEqual(Array.from(hexToBytes("0a1bff")), [10, 27, 255]);

    const key = USDC_MINT.toBase58();
    assert.equal(short(USDC_MINT), `${key.slice(0, 4)}…${key.slice(-4)}`);
    assert.equal(
      explorerTx("5sigExample"),
      "https://explorer.solana.com/tx/5sigExample?cluster=devnet",
    );
    assert.equal(
      explorerAddress(key),
      `https://explorer.solana.com/address/${key}?cluster=devnet`,
    );

    assert.equal(advanceStatus({ requested: {} }), "requested");
    assert.equal(advanceStatus({ active: {} }), "active");
    assert.equal(advanceStatus({ repaid: {} }), "repaid");
    assert.equal(advanceStatus({ cancelled: {} }), "cancelled");
  });
});
