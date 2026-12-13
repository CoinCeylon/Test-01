// Offline sanity test: builds the attendance transaction from a fake UTxO and checks the result.
// No network, wallet or real funds involved. Run with: npm test
import assert from "node:assert/strict";
import { MeshWallet } from "@meshsdk/core";
import { buildAttendanceTx, buildMetadata, attendanceHash, ATTENDANCE_LABEL } from "../src/chain.js";

// A throwaway wallet generated in memory, used only to get a valid Preprod address.
const mnemonic = MeshWallet.brew();
const wallet = new MeshWallet({ networkId: 0, key: { type: "mnemonic", words: mnemonic } });
await wallet.init?.();
const address = await wallet.getChangeAddress();
assert.ok(address.startsWith("addr_test1"), "expected a testnet address");

const utxos = [
  {
    input: { txHash: "a".repeat(64), outputIndex: 0 },
    output: { address, amount: [{ unit: "lovelace", quantity: "50000000" }] },
  },
];

const metadata = await buildMetadata("UniHack 2026 Grand Finale", "student-001", 1_800_000_000_000);
assert.equal(metadata.who, await attendanceHash("UniHack 2026 Grand Finale", "student-001"));
assert.equal(metadata.who.length, 64);
assert.notEqual(metadata.who, await attendanceHash("UniHack 2026 Grand Finale", "student-002"));

const txHex = await buildAttendanceTx({ utxos, changeAddress: address, metadata });
assert.match(txHex, /^[0-9a-f]+$/i);
assert.ok(txHex.length > 100);
// Label 7777 = 0x1e61 appears CBOR-encoded in the auxiliary data.
assert.ok(txHex.includes("191e61"), `metadata label ${ATTENDANCE_LABEL} not found in transaction`);

await assert.rejects(() => buildMetadata("", "x"), /fill in both/);
console.log("OK: attendance transaction built, metadata label present, hashing behaves.");
