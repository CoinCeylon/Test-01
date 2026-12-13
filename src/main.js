import { BrowserWallet } from "@meshsdk/core";
import { buildAttendanceTx, buildMetadata, fetchAttendance, attendanceHash } from "./chain.js";

const KOIOS_URL = import.meta.env.VITE_KOIOS_URL || "/koios";
const EXPLORER_URL = import.meta.env.VITE_EXPLORER_URL || "https://preprod.cexplorer.io";
const PREPROD_NETWORK_ID = 0; // 0 = any testnet, 1 = mainnet

const $ = (id) => document.getElementById(id);
let wallet = null;

function setStatus(el, text, kind = "") {
  el.className = `status ${kind}`.trim();
  el.textContent = text;
}

function txLink(hash) {
  const a = document.createElement("a");
  a.href = `${EXPLORER_URL}/tx/${hash}`;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = hash;
  return a;
}

function renderWalletButtons() {
  const list = $("wallet-list");
  list.replaceChildren();
  const installed = BrowserWallet.getInstalledWallets();
  if (installed.length === 0) {
    setStatus($("wallet-status"), "No Cardano wallet found. Install Lace (lace.io), switch it to Preprod, then reload this page.", "err");
    return;
  }
  for (const w of installed) {
    const btn = document.createElement("button");
    btn.className = "secondary";
    btn.textContent = `Connect ${w.name}`;
    btn.addEventListener("click", () => connect(w.id ?? w.name));
    list.append(btn);
  }
}

async function connect(name) {
  setStatus($("wallet-status"), "Waiting for wallet approval…");
  try {
    const w = await BrowserWallet.enable(name);
    const networkId = await w.getNetworkId();
    if (networkId !== PREPROD_NETWORK_ID) {
      throw new Error("Your wallet is on mainnet. Switch it to the Preprod testnet and try again.");
    }
    wallet = w;
    const address = await w.getChangeAddress();
    setStatus($("wallet-status"), `Connected (Preprod): ${address.slice(0, 20)}…${address.slice(-8)}`, "ok");
    $("record").disabled = false;
  } catch (err) {
    wallet = null;
    $("record").disabled = true;
    setStatus($("wallet-status"), err.message || String(err), "err");
  }
}

async function record() {
  const status = $("record-status");
  $("record").disabled = true;
  try {
    const metadata = await buildMetadata($("event").value, $("attendee").value);
    setStatus(status, "Building transaction…");
    const [utxos, changeAddress] = await Promise.all([wallet.getUtxos(), wallet.getChangeAddress()]);
    if (!utxos || utxos.length === 0) {
      throw new Error("Your wallet has no test ADA. Get some from the Preprod faucet first.");
    }
    const unsignedTx = await buildAttendanceTx({ utxos, changeAddress, metadata });
    setStatus(status, "Please approve the transaction in your wallet…");
    const signedTx = await wallet.signTx(unsignedTx);
    setStatus(status, "Submitting to the Preprod network…");
    const txHash = await wallet.submitTx(signedTx);
    status.className = "status ok";
    status.replaceChildren("Recorded! Transaction hash: ", txLink(txHash), ". It can take about a minute to appear on the explorer.");
    $("verify-tx").value = txHash;
    $("verify-event").value = $("event").value;
  } catch (err) {
    setStatus(status, err?.info || err?.message || String(err), "err");
  } finally {
    $("record").disabled = !wallet;
  }
}

async function verify() {
  const status = $("verify-status");
  const txHash = $("verify-tx").value.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(txHash)) {
    setStatus(status, "That does not look like a transaction hash (64 hex characters).", "err");
    return;
  }
  setStatus(status, "Looking up the transaction…");
  try {
    const meta = await fetchAttendance(txHash, KOIOS_URL);
    if (!meta) {
      setStatus(status, "No attendance record found for this transaction yet. If you just submitted it, wait a minute and try again.", "err");
      return;
    }
    const when = new Date(meta.ts * 1000).toLocaleString();
    let message = `Found a record for event “${meta.event}”, recorded ${when}.`;
    const event = $("verify-event").value.trim();
    const attendee = $("verify-attendee").value.trim();
    if (attendee) {
      const hash = await attendanceHash(event || meta.event, attendee);
      const match = hash === meta.who;
      message += match ? " ✓ This attendee ID matches the record." : " ✗ This attendee ID does NOT match the record.";
      setStatus(status, message, match ? "ok" : "err");
    } else {
      setStatus(status, message, "ok");
    }
  } catch (err) {
    setStatus(status, err.message || String(err), "err");
  }
}

$("record").addEventListener("click", record);
$("verify").addEventListener("click", verify);
// Wallet extensions inject themselves a moment after page load.
window.addEventListener("load", () => setTimeout(renderWalletButtons, 300));
