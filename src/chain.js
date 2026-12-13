// Core Cardano logic: build the attendance transaction and read it back.
// Kept free of any DOM code so it can be tested from Node (see scripts/test-build-tx.mjs).
import { MeshTxBuilder } from "@meshsdk/core";

// Unregistered metadata label used by this demo app (testnet only).
export const ATTENDANCE_LABEL = 7777;
export const APP_TAG = "attendance-proof";
// 2 ADA sent back to yourself. A Cardano output must hold a minimum amount, so we keep it
// comfortably above the minimum. You only pay the small network fee.
export const SELF_SEND_LOVELACE = "2000000";

const encoder = new TextEncoder();

/** SHA-256 of `event:attendeeId` as a hex string. Only this hash goes on-chain, never the raw ID. */
export async function attendanceHash(event, attendeeId) {
  const data = encoder.encode(`${event.trim()}:${attendeeId.trim()}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Build the metadata object stored in the transaction. Cardano strings are limited to 64 bytes. */
export async function buildMetadata(event, attendeeId, now = Date.now()) {
  const cleanEvent = event.trim();
  if (!cleanEvent || !attendeeId.trim()) throw new Error("Please fill in both the event name and your attendee ID.");
  if (encoder.encode(cleanEvent).length > 64) throw new Error("Event name must be 64 bytes or fewer.");
  return {
    app: APP_TAG,
    v: 1,
    event: cleanEvent,
    who: await attendanceHash(cleanEvent, attendeeId), // 64 hex characters = 64 bytes
    ts: Math.floor(now / 1000),
  };
}

/** Build an unsigned transaction: send 2 ADA to yourself with the attendance metadata attached. */
export async function buildAttendanceTx({ utxos, changeAddress, metadata }) {
  const txBuilder = new MeshTxBuilder({});
  txBuilder.setNetwork("preprod");
  return txBuilder
    .txOut(changeAddress, [{ unit: "lovelace", quantity: SELF_SEND_LOVELACE }])
    .metadataValue(ATTENDANCE_LABEL, metadata)
    .changeAddress(changeAddress)
    .selectUtxosFrom(utxos)
    .complete();
}

/** Ask a public Koios node for the metadata of a transaction. Returns the attendance object or null. */
export async function fetchAttendance(txHash, koiosUrl) {
  const res = await fetch(`${koiosUrl}/tx_metadata`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ _tx_hashes: [txHash.trim()] }),
  });
  if (!res.ok) throw new Error(`Koios returned HTTP ${res.status}`);
  const rows = await res.json();
  const meta = rows?.[0]?.metadata?.[String(ATTENDANCE_LABEL)];
  return meta && meta.app === APP_TAG ? meta : null;
}
