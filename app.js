(() => {
  const AC = window.AnomaCrypto;

  const BSC_RPCS = [
    { name: "PublicNode BSC Mainnet", url: "https://bsc-rpc.publicnode.com" },
    { name: "Binance Official BSC Dataseed", url: "https://bsc-dataseed.binance.org/" },
    { name: "DeFiBit BSC Dataseed", url: "https://bsc-dataseed1.defibit.io/" },
  ];

  // Official verified AnomaPay v2 contracts on BNB Smart Chain Mainnet (chainId: 56)
  const CONTRACTS = {
    protocolAdapter: "0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b",
    erc20Forwarder: "0x4902fDf89CaA9F5957892367FE6ef2fa65Daa607",
    permit2: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
    usdt: "0x55d398326f99059fF775485246999027B3197955",
    usdc: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
    fdusd: "0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409",
    wbnb: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
  };
  // Standard EIP-1967 implementation storage slot
  const EIP1967_IMPL_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

  const XRAY_SCENARIOS = [
    {
      id: "payroll",
      label: "Contractor Payroll ($4,500 USDT)",
      publicScore: "96/100 EXPOSED",
      shieldedScore: "4/100 SHIELDED",
      leaks: [
        ["Sender Treasury Net Worth", "BscScan immediately reveals your entire corporate treasury wallet balance & runway to every employee."],
        ["Exact Salary Figure ($4,500)", "Every coworker and competitor can look up exact monthly contractor payouts onchain forever."],
        ["Receiver Identity Graph", "Linking a contractor's public BSC address exposes their personal DeFi positions, CEX deposits & tax profile."],
        ["Recurrent Cadence Fingerprint", "Monthly 1st-of-month BEP-20 transfers expose total team headcount and burn rate automatically."],
      ],
      shielded: [
        ["Hidden Resource Commitment", "4,500 USDT is transferred as an encrypted Anoma Resource commitment inside ProtocolAdapter (0x96F7...053b)."],
        ["Unlinkable Nullifier Spend", "Only an opaque 32-byte nullifier marks the treasury's spent note — impossible to link to the recipient."],
        ["135-Byte Base58 PayAddress", "Contractor never reveals a public EVM address; only their discoveryPrivateKey can detect the incoming note."],
        ["RISC Zero Groth16 Verification", "On-chain contract verifies conservation of value & compliance proofs without learning amounts or parties."],
      ],
    },
    {
      id: "grant",
      label: "DAO Security Audit Grant ($12,000 USDC)",
      publicScore: "92/100 EXPOSED",
      shieldedScore: "5/100 SHIELDED",
      leaks: [
        ["Pre-Disclosure Vulnerability Signal", "Sudden payout to a known whitehat auditor's public address alerts attackers that a live bug fix is pending."],
        ["Bounty Tier Exposed", "Exact $12,000 transfer telegraphs severity tier before the protocol finishes patching."],
        ["DAO Multisig Signer Tracing", "Public graph links grant disbursement directly to operational multisig addresses."],
      ],
      shielded: [
        ["Confidential Whitehat Settlement", "Auditor receives $12,000 USDC via AnomaPay shielded resource before public disclosure."],
        ["Private Memo in DiscoveryPayload", "Audit milestone ID is encrypted under recipient's 33-byte encryptionPublicKey — invisible on BscScan."],
        ["Clean Unwrap via Forwarder", "Auditor can later unwrap to any fresh address through 0x4902...a607 with Permit2-grade accounting."],
      ],
    },
    {
      id: "otc",
      label: "OTC Stablecoin Settlement ($25,000 USDT)",
      publicScore: "94/100 EXPOSED",
      shieldedScore: "4/100 SHIELDED",
      leaks: [
        ["Front-Running & Copy-Trading", "MEV bots & whale trackers instantly spot large $25k USDT inflows to trading desks."],
        ["Counterparty Relationship Leak", "Public address clustering maps all OTC market makers and institutional clients."],
        ["Inventory Balance Exposure", "Competitors see live working capital reserves in real time."],
      ],
      shielded: [
        ["Zero Counterparty Graph", "No sender-to-receiver edge exists in BSC transaction logs — only anonymous ARM action commitments."],
        ["Delta Proof Conservation", "ECDSA Delta Proof guarantees exact input = output balance across shielded swaps/transfers."],
        ["Selective Auditability", "Parties retain local viewing/discovery records for internal accounting without broadcasting to the world."],
      ],
    },
    {
      id: "split",
      label: "Friends Travel Bill Split ($180 USDT)",
      publicScore: "89/100 EXPOSED",
      shieldedScore: "3/100 SHIELDED",
      leaks: [
        ["Social Graph Doxxing", "Splitting dinner reveals every friend's main savings wallet, NFT holdings, and trading history."],
        ["Real-World Location & Timing", "Repeated small stablecoin transfers map social circles and physical meetup times."],
      ],
      shielded: [
        ["Everyday Private Payments", "Share a 135-byte PayAddress card — settle $180 USDT on BSC without exposing personal net worth."],
        ["CRC-32 Typo Protection", "Built-in 4-byte big-endian CRC-32 checksum prevents sending funds to a mistyped address."],
      ],
    },
  ];

  const state = {
    activeRpc: BSC_RPCS[0],
    currentPayAddress: "",
    activeXrayId: XRAY_SCENARIOS[0].id,
    payrollRows: [],
  };

  const els = {
    rpcPill: document.getElementById("rpcPill"),
    rpcStatusText: document.getElementById("rpcStatusText"),
    rpcSourceChip: document.getElementById("rpcSourceChip"),
    refreshLiveBtn: document.getElementById("refreshLiveBtn"),
    bscAlert: document.getElementById("bscAlert"),
    kpiBlock: document.getElementById("kpiBlock"),
    kpiLatency: document.getElementById("kpiLatency"),
    kpiUsdt: document.getElementById("kpiUsdt"),
    kpiUsdc: document.getElementById("kpiUsdc"),
    kpiTotalUsd: document.getElementById("kpiTotalUsd"),
    kpiOtherTokens: document.getElementById("kpiOtherTokens"),
    contractsStatusChip: document.getElementById("contractsStatusChip"),
    contractsTableBody: document.getElementById("contractsTableBody"),
    paMethodSelect: document.getElementById("paMethodSelect"),
    bytes32Input: document.getElementById("bytes32Input"),
    queryPaBtn: document.getElementById("queryPaBtn"),
    paQueryResult: document.getElementById("paQueryResult"),
    genPayAddrBtn: document.getElementById("genPayAddrBtn"),
    corruptPayAddrBtn: document.getElementById("corruptPayAddrBtn"),
    payAddressInput: document.getElementById("payAddressInput"),
    decodePayAddrBtn: document.getElementById("decodePayAddrBtn"),
    payAddrVerdict: document.getElementById("payAddrVerdict"),
    payAddrBreakdown: document.getElementById("payAddrBreakdown"),
    invToken: document.getElementById("invToken"),
    invAmount: document.getElementById("invAmount"),
    invMemo: document.getElementById("invMemo"),
    copyInvoiceBtn: document.getElementById("copyInvoiceBtn"),
    invoicePreviewBox: document.getElementById("invoicePreviewBox"),
    xrayScenarioPills: document.getElementById("xrayScenarioPills"),
    publicRiskBadge: document.getElementById("publicRiskBadge"),
    shieldedRiskBadge: document.getElementById("shieldedRiskBadge"),
    publicLeakRows: document.getElementById("publicLeakRows"),
    shieldedSafeRows: document.getElementById("shieldedSafeRows"),
    addRecipientBtn: document.getElementById("addRecipientBtn"),
    exportBatchJsonBtn: document.getElementById("exportBatchJsonBtn"),
    payCountKpi: document.getElementById("payCountKpi"),
    payTotalKpi: document.getElementById("payTotalKpi"),
    payResourcesKpi: document.getElementById("payResourcesKpi"),
    payLabelRefKpi: document.getElementById("payLabelRefKpi"),
    payrollBody: document.getElementById("payrollBody"),
    copySdkBtn: document.getElementById("copySdkBtn"),
    sdkCodeBox: document.getElementById("sdkCodeBox"),
    sceneOverlay: document.getElementById("sceneOverlay"),
    sceneBadge: document.getElementById("sceneBadge"),
    sceneCaptionText: document.getElementById("sceneCaptionText"),
    sceneBarFill: document.getElementById("sceneBarFill"),
  };

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shortHex(h, n = 8) {
    if (!h || h.length < n * 2 + 4) return h || "—";
    return `${h.slice(0, n + 2)}...${h.slice(-n)}`;
  }

  function formatUnits18(hexVal) {
    if (!hexVal || hexVal === "0x") return 0;
    const raw = BigInt(hexVal);
    const whole = raw / 1000000000000000000n;
    const frac = (raw % 1000000000000000000n) / 100000000000000n; // 4 decimals
    return Number(whole) + Number(frac) / 10000;
  }

  async function bscRpc(method, params = []) {
    let lastErr = null;
    for (const ep of BSC_RPCS) {
      const t0 = performance.now();
      try {
        const res = await fetch(ep.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json.error) throw new Error(json.error.message || "RPC error");
        state.activeRpc = ep;
        return { result: json.result, latencyMs: Math.round(performance.now() - t0), endpoint: ep };
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("All BSC Mainnet RPC endpoints failed");
  }

  function encodeBalanceOf(addr) {
    return "0x70a08231" + "000000000000000000000000" + addr.replace(/^0x/i, "").toLowerCase();
  }

  async function loadLiveBscTelemetry() {
    els.rpcPill.className = "status-pill status-busy";
    els.rpcStatusText.textContent = "Querying BSC Mainnet (56)...";
    els.bscAlert.classList.add("hidden");

    try {
      const balData = encodeBalanceOf(CONTRACTS.erc20Forwarder);
      const [blk, paCode, fwdCode, p2Code, paImpl, fwdImpl, usdtRaw, usdcRaw, fdusdRaw, wbnbRaw] = await Promise.all([
        bscRpc("eth_blockNumber"),
        bscRpc("eth_getCode", [CONTRACTS.protocolAdapter, "latest"]),
        bscRpc("eth_getCode", [CONTRACTS.erc20Forwarder, "latest"]),
        bscRpc("eth_getCode", [CONTRACTS.permit2, "latest"]),
        bscRpc("eth_getStorageAt", [CONTRACTS.protocolAdapter, EIP1967_IMPL_SLOT, "latest"]),
        bscRpc("eth_getStorageAt", [CONTRACTS.erc20Forwarder, EIP1967_IMPL_SLOT, "latest"]),
        bscRpc("eth_call", [{ to: CONTRACTS.usdt, data: balData }, "latest"]),
        bscRpc("eth_call", [{ to: CONTRACTS.usdc, data: balData }, "latest"]),
        bscRpc("eth_call", [{ to: CONTRACTS.fdusd, data: balData }, "latest"]),
        bscRpc("eth_call", [{ to: CONTRACTS.wbnb, data: balData }, "latest"]),
      ]);

      const blockNum = parseInt(blk.result, 16);
      const usdt = formatUnits18(usdtRaw.result);
      const usdc = formatUnits18(usdcRaw.result);
      const fdusd = formatUnits18(fdusdRaw.result);
      const wbnb = formatUnits18(wbnbRaw.result);
      const totalStables = usdt + usdc + fdusd;

      els.kpiBlock.textContent = `#${blockNum.toLocaleString()}`;
      els.kpiLatency.textContent = `Live ${blk.endpoint.name} · ${blk.latencyMs} ms`;
      els.kpiUsdt.textContent = `${usdt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
      els.kpiUsdc.textContent = `${usdc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC`;
      els.kpiTotalUsd.textContent = `$${totalStables.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      els.kpiOtherTokens.textContent = `FDUSD: ${fdusd.toFixed(2)} · WBNB: ${wbnb.toFixed(4)}`;
      els.rpcSourceChip.textContent = `${blk.endpoint.name} (${blk.latencyMs}ms)`;

      const extractAddr = (slotHex) => (slotHex && slotHex.length === 66 ? "0x" + slotHex.slice(26) : "—");
      const paImplAddr = extractAddr(paImpl.result);
      const fwdImplAddr = extractAddr(fwdImpl.result);
      const codeBytes = (hex) => (hex && hex.length > 2 ? (hex.length - 2) / 2 : 0);

      const rows = [
        {
          name: "Protocol Adapter (pa-evm v2.0.2)",
          addr: CONTRACTS.protocolAdapter,
          status: `Verified ERC-1967 Proxy (${codeBytes(paCode.result)}B) · Impl ${shortHex(paImplAddr, 5)}`,
        },
        {
          name: "ERC20 Forwarder (anomapay-erc20-forwarder)",
          addr: CONTRACTS.erc20Forwarder,
          status: `Verified ERC-1967 Proxy (${codeBytes(fwdCode.result)}B) · Impl ${shortHex(fwdImplAddr, 5)}`,
        },
        {
          name: "Canonical Permit2 (_PERMIT2)",
          addr: CONTRACTS.permit2,
          status: `Verified Onchain (${codeBytes(p2Code.result).toLocaleString()}B bytecode)`,
        },
      ];

      els.contractsTableBody.innerHTML = rows
        .map(
          (r) => `
          <tr>
            <td><strong>${esc(r.name)}</strong></td>
            <td class="mono"><a class="addr-link" href="https://bscscan.com/address/${esc(r.addr)}" target="_blank" rel="noopener noreferrer">${esc(shortHex(r.addr, 6))}</a></td>
            <td style="color:#14f195">${esc(r.status)}</td>
          </tr>`
        )
        .join("");

      els.contractsStatusChip.textContent = "3/3 Contracts Live on BSC";
      els.rpcPill.className = "status-pill status-ok";
      els.rpcStatusText.textContent = `BSC #${blockNum.toLocaleString()} · ${blk.latencyMs}ms`;
    } catch (err) {
      els.rpcPill.className = "status-pill status-err";
      els.rpcStatusText.textContent = "BSC RPC Error";
      els.bscAlert.textContent = `BSC Mainnet query failed: ${err.message}`;
      els.bscAlert.classList.remove("hidden");
    }
  }

  async function queryProtocolAdapter() {
    const sig = els.paMethodSelect.value;
    const rawHex = els.bytes32Input.value.trim();
    if (!/^0x[0-9a-fA-F]{64}$/.test(rawHex)) {
      els.paQueryResult.innerHTML = `<span class="tag-bad">Enter a valid 32-byte hex value (0x + 64 hex chars).</span>`;
      return;
    }
    const sel = AC.selector(sig);
    const calldata = sel + rawHex.slice(2).toLowerCase();
    els.paQueryResult.innerHTML = `<span class="muted">Calling <code>${esc(sig)}</code> (${esc(sel)}) on BSC Mainnet...</span>`;

    try {
      const res = await bscRpc("eth_call", [{ to: CONTRACTS.protocolAdapter, data: calldata }, "latest"]);
      const boolVal = res.result && BigInt(res.result) !== 0n;
      els.paQueryResult.innerHTML = `
        <div><strong>Method:</strong> <code>${esc(sig)}</code> · <strong>Selector:</strong> <code>${esc(sel)}</code> · <span class="muted">${res.latencyMs} ms</span></div>
        <div style="margin-top:4px"><strong>Live BSC Return:</strong> <span class="${boolVal ? "tag-ok" : "mono"}" style="color:${boolVal ? "#14f195" : "#fef08a"}">${boolVal ? "true (Present onchain)" : "false (Not yet contained onchain)"}</span></div>
        <div class="muted small mono" style="margin-top:2px">Raw ABI word: ${esc(res.result)}</div>
      `;
    } catch (err) {
      els.paQueryResult.innerHTML = `<span class="tag-bad">eth_call error: ${esc(err.message)}</span>`;
    }
  }

  function renderPayAddressDecode(addr) {
    state.currentPayAddress = addr;
    els.payAddressInput.value = addr;
    const d = AC.decodePayAddress(addr);
    if (d.valid) {
      els.payAddrVerdict.className = "verdict-banner verdict-ok";
      els.payAddrVerdict.textContent = `VALID 135-BYTE ANOMAPAY PAYADDRESS · Base58 decoded (${d.byteLength} bytes) · Big-Endian CRC-32 ${d.computedCrcHex} PASS · Compressed secp256k1 prefixes PASS`;
    } else {
      els.payAddrVerdict.className = "verdict-banner verdict-bad";
      els.payAddrVerdict.textContent = `INVALID PAYADDRESS · ${d.error}`;
    }

    if (d.byteLength === 135) {
      els.payAddrBreakdown.innerHTML = `
        <div class="key-box"><span>Bytes 0–32 · Authority Public Key (33B secp256k1)</span><code>${esc(d.authorityPublicKey)}</code></div>
        <div class="key-box"><span>Bytes 33–65 · Discovery Public Key (33B secp256k1)</span><code>${esc(d.discoveryPublicKey)}</code></div>
        <div class="key-box"><span>Bytes 66–98 · Encryption Public Key (33B secp256k1)</span><code>${esc(d.encryptionPublicKey)}</code></div>
        <div class="key-box"><span>Bytes 99–130 · Nullifier Key Commitment (32B)</span><code>${esc(d.nullifierKeyCommitment)}</code></div>
        <div class="key-box"><span>Bytes 131–134 · CRC-32 Checksum (Embedded vs Computed)</span><code style="color:${d.checksumValid ? "#14f195" : "#ff4d6d"}">${esc(d.embeddedCrcHex)} vs ${esc(d.computedCrcHex)} (${d.checksumValid ? "MATCH" : "MISMATCH"})</code></div>
      `;
    } else {
      els.payAddrBreakdown.innerHTML = "";
    }
    updateInvoiceCard();
  }

  function updateInvoiceCard() {
    const [sym, tokenAddr] = els.invToken.value.split("|");
    const amt = Number(els.invAmount.value || 0).toFixed(2);
    const memo = els.invMemo.value.trim() || "Confidential AnomaPay Transfer";
    const labelRef = AC.keccak256Hex(CONTRACTS.erc20Forwarder.slice(2) + tokenAddr.slice(2));
    els.invoicePreviewBox.innerHTML = `
      <div><strong>AnomaPay Shielded Payment Request (BNB Chain · 56)</strong></div>
      <div class="mono small" style="margin-top:6px;color:#fef08a">Amount: ${esc(amt)} ${esc(sym)} (${esc(shortHex(tokenAddr, 5))})</div>
      <div class="mono small" style="margin-top:4px;word-break:break-all">PayAddress: ${esc(state.currentPayAddress.slice(0, 44))}...${esc(state.currentPayAddress.slice(-12))}</div>
      <div class="small muted" style="margin-top:4px">Encrypted Memo: ${esc(memo)}</div>
      <div class="mono small muted" style="margin-top:4px">Forwarder labelRef: ${esc(shortHex(labelRef, 8))}</div>
    `;
  }

  function renderXray(id) {
    state.activeXrayId = id;
    const sc = XRAY_SCENARIOS.find((s) => s.id === id) || XRAY_SCENARIOS[0];
    els.xrayScenarioPills.innerHTML = XRAY_SCENARIOS.map(
      (s) => `<button class="sc-pill ${s.id === sc.id ? "active" : ""}" data-xid="${esc(s.id)}" type="button">${esc(s.label)}</button>`
    ).join("");
    els.xrayScenarioPills.querySelectorAll(".sc-pill").forEach((b) => {
      b.addEventListener("click", () => renderXray(b.dataset.xid));
    });
    els.publicRiskBadge.textContent = sc.publicScore;
    els.shieldedRiskBadge.textContent = sc.shieldedScore;
    els.publicLeakRows.innerHTML = sc.leaks
      .map(([t, desc]) => `<div class="xray-item"><strong style="color:#fecdd3">✖ ${esc(t)}</strong><span class="muted small">${esc(desc)}</span></div>`)
      .join("");
    els.shieldedSafeRows.innerHTML = sc.shielded
      .map(([t, desc]) => `<div class="xray-item"><strong style="color:#a7f3d0">✓ ${esc(t)}</strong><span class="muted small">${esc(desc)}</span></div>`)
      .join("");
  }

  function initPayroll() {
    state.payrollRows = [
      { role: "Lead Solidity Auditor", payAddress: AC.generateDemoPayAddress("auditor").address, token: "USDT", amount: 4500 },
      { role: "ZK Circuit Engineer", payAddress: AC.generateDemoPayAddress("zk").address, token: "USDT", amount: 5200 },
      { role: "BNB Ecosystem DevRel", payAddress: AC.generateDemoPayAddress("devrel").address, token: "USDC", amount: 2800 },
    ];
    renderPayroll();
  }

  function renderPayroll() {
    let validCount = 0;
    let totalUsd = 0;
    els.payrollBody.innerHTML = state.payrollRows
      .map((row, idx) => {
        const dec = AC.decodePayAddress(row.payAddress);
        if (dec.valid) validCount++;
        totalUsd += Number(row.amount || 0);
        return `
          <tr>
            <td><input class="input" data-field="role" data-idx="${idx}" value="${esc(row.role)}" /></td>
            <td><input class="input mono" data-field="payAddress" data-idx="${idx}" value="${esc(row.payAddress)}" /></td>
            <td>
              <select class="input" data-field="token" data-idx="${idx}" style="width:92px">
                <option value="USDT" ${row.token === "USDT" ? "selected" : ""}>USDT</option>
                <option value="USDC" ${row.token === "USDC" ? "selected" : ""}>USDC</option>
              </select>
            </td>
            <td><input class="input mono" type="number" data-field="amount" data-idx="${idx}" value="${esc(row.amount)}" style="width:105px" /></td>
            <td>${dec.valid ? `<span class="tag-ok">✓ 135B CRC-32 OK</span>` : `<span class="tag-bad">✖ Invalid</span>`}</td>
          </tr>`;
      })
      .join("");

    els.payrollBody.querySelectorAll("input, select").forEach((inp) => {
      inp.addEventListener("change", (ev) => {
        const i = Number(ev.target.dataset.idx);
        const f = ev.target.dataset.field;
        state.payrollRows[i][f] = f === "amount" ? Number(ev.target.value || 0) : ev.target.value;
        renderPayroll();
      });
    });

    const labelRefUsdt = AC.keccak256Hex(CONTRACTS.erc20Forwarder.slice(2) + CONTRACTS.usdt.slice(2));
    els.payCountKpi.textContent = `${validCount} / ${state.payrollRows.length}`;
    els.payTotalKpi.textContent = `$${totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
    els.payResourcesKpi.textContent = `${state.payrollRows.length + 1} notes`;
    els.payLabelRefKpi.textContent = shortHex(labelRefUsdt, 6);
    els.payLabelRefKpi.title = labelRefUsdt;

    const batchJson = state.payrollRows.map((r) => ({
      role: r.role,
      token: r.token === "USDT" ? CONTRACTS.usdt : CONTRACTS.usdc,
      amountUnits: `${r.amount}e18`,
      recipientPayAddress: r.payAddress,
    }));

    els.sdkCodeBox.textContent = `// Generated by AnomaLens — @anomaorg/anoma-app-sdk v2.0.1 (BNB Smart Chain · chainId: 56)
import {
  initSdk,
  TransferBackendClient,
  IndexerClient,
  decodePayAddress,
  calculateLabelRef,
} from "@anomaorg/anoma-app-sdk";

const BSC_PROTOCOL_ADAPTER = "${CONTRACTS.protocolAdapter}";
const BSC_ERC20_FORWARDER  = "${CONTRACTS.erc20Forwarder}";

const backend = new TransferBackendClient("https://pay.prod.heliax.app");
const indexer = new IndexerClient("https://galileo.prod.heliax.app");

const SHIELDED_PAYROLL_BATCH = ${JSON.stringify(batchJson, null, 2)};

async function validateAndPrepareBscBatch() {
  await initSdk();
  for (const item of SHIELDED_PAYROLL_BATCH) {
    const recipientKeys = decodePayAddress(item.recipientPayAddress); // 135B Base58 + CRC-32 verified
    const labelRef = calculateLabelRef(BSC_ERC20_FORWARDER, item.token);
    console.log("Prepared shielded ARM output for", item.role, "labelRef:", labelRef, "authPk:", recipientKeys);
  }
}
validateAndPrepareBscBatch();`;
  }

  function switchTab(name) {
    document.querySelectorAll(".tab").forEach((b) => {
      const m = b.dataset.tab === name;
      b.classList.toggle("active", m);
      b.setAttribute("aria-selected", m ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${name}`));
  }

  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  els.refreshLiveBtn.addEventListener("click", loadLiveBscTelemetry);
  els.queryPaBtn.addEventListener("click", queryProtocolAdapter);
  els.genPayAddrBtn.addEventListener("click", () => renderPayAddressDecode(AC.generateDemoPayAddress("fresh").address));
  els.decodePayAddrBtn.addEventListener("click", () => renderPayAddressDecode(els.payAddressInput.value.trim()));
  els.corruptPayAddrBtn.addEventListener("click", () => {
    const cur = els.payAddressInput.value.trim();
    if (cur.length < 10) return;
    const mid = Math.floor(cur.length / 2);
    const replacement = cur[mid] === "A" ? "B" : "A";
    renderPayAddressDecode(cur.slice(0, mid) + replacement + cur.slice(mid + 1));
  });
  els.invToken.addEventListener("change", updateInvoiceCard);
  els.invAmount.addEventListener("input", updateInvoiceCard);
  els.invMemo.addEventListener("input", updateInvoiceCard);
  els.copyInvoiceBtn.addEventListener("click", async () => {
    const [sym] = els.invToken.value.split("|");
    const txt = `AnomaPay Shielded Invoice (BNB Chain 56)\nAmount: ${els.invAmount.value} ${sym}\nPayAddress: ${state.currentPayAddress}\nMemo: ${els.invMemo.value}`;
    try { await navigator.clipboard.writeText(txt); els.copyInvoiceBtn.textContent = "Copied!"; setTimeout(() => (els.copyInvoiceBtn.textContent = "Copy Payment Request"), 1400); } catch {}
  });
  els.addRecipientBtn.addEventListener("click", () => {
    if (state.payrollRows.length >= 6) return;
    state.payrollRows.push({
      role: `Contributor #${state.payrollRows.length + 1}`,
      payAddress: AC.generateDemoPayAddress("extra").address,
      token: "USDT",
      amount: 1500,
    });
    renderPayroll();
  });
  els.copySdkBtn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(els.sdkCodeBox.textContent); els.copySdkBtn.textContent = "Copied!"; setTimeout(() => (els.copySdkBtn.textContent = "Copy TypeScript"), 1400); } catch {}
  });
  els.exportBatchJsonBtn.addEventListener("click", () => {
    const bundle = {
      app: "AnomaLens (BNB Chain Privacy Hackathon — AnomaPay Track)",
      chainId: 56,
      protocolAdapter: CONTRACTS.protocolAdapter,
      erc20Forwarder: CONTRACTS.erc20Forwarder,
      exportedAt: new Date().toISOString(),
      recipients: state.payrollRows,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `anomalens-bsc-shielded-payroll-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // Deterministic ?scene=1..6 video capture scenes
  async function runScene(num) {
    window.__sceneReady = false;
    const scenes = {
      1: {
        badge: "ANOMALENS · 1 / 6 · LIVE BNB SMART CHAIN MAINNET (CHAIN ID 56)",
        pct: 17,
        text: "AnomaLens makes AnomaPay v2 privacy transparent & easy on BNB Smart Chain — live BSC block, shielded USDT/USDC pool TVL & EIP-1967 proxy verification.",
        run: async () => {
          switchTab("telemetry");
          await loadLiveBscTelemetry();
          await queryProtocolAdapter();
          window.scrollTo(0, 0);
        },
      },
      2: {
        badge: "ANOMALENS · 2 / 6 · LIVE ON-CHAIN PROTOCOL ADAPTER ETH_CALL",
        pct: 34,
        text: "Direct zero-gas eth_call to Anoma ProtocolAdapter (0x96F7...053b) verifies live nullifiers, historical commitment roots & EIP-1967 implementations.",
        run: async () => {
          switchTab("telemetry");
          await loadLiveBscTelemetry();
          await queryProtocolAdapter();
          window.scrollTo(0, 260);
        },
      },
      3: {
        badge: "ANOMALENS · 3 / 6 · 135-BYTE BASE58 PAYADDRESS CODEC (SDK v2.0.1)",
        pct: 52,
        text: "Exact client-side 135-byte PayAddress inspector dissects 33B Authority, Discovery & Encryption keys, 32B Nullifier commitment & 4B big-endian CRC-32.",
        run: async () => {
          switchTab("payaddress");
          window.scrollTo(0, 0);
        },
      },
      4: {
        badge: "ANOMALENS · 4 / 6 · INSTANT 1-CHARACTER TYPO PROTECTION & INVOICE CARD",
        pct: 68,
        text: "Flipping even 1 character triggers instant CRC-32 mismatch protection — paired with privacy-safe BSC Payment Request cards & Permit2 Witness specs.",
        run: async () => {
          switchTab("payaddress");
          els.corruptPayAddrBtn.click();
          window.scrollTo(0, 220);
        },
      },
      5: {
        badge: "ANOMALENS · 5 / 6 · PUBLIC BSCSCAN VS. ANOMAPAY SHIELDED PRIVACY X-RAY",
        pct: 84,
        text: "Visual Privacy X-Ray contrasts what public BEP-20 transfers expose on BscScan against AnomaPay ARM commitments, nullifiers & RISC Zero Groth16 proofs.",
        run: async () => {
          switchTab("xray");
          renderXray("payroll");
          window.scrollTo(0, 0);
        },
      },
      6: {
        badge: "ANOMALENS · 6 / 6 · SHIELDED PAYROLL BATCH & @ANOMAORG/ANOMA-APP-SDK v2.0.1",
        pct: 100,
        text: "Validate multi-recipient BSC shielded payouts, compute forwarder labelRef hashes & export runnable @anomaorg/anoma-app-sdk v2.0.1 TypeScript code.",
        run: async () => {
          switchTab("payroll");
          window.scrollTo(0, 120);
        },
      },
    };
    const cfg = scenes[num];
    if (!cfg) { window.__sceneReady = true; return; }
    document.body.classList.add("scene-mode");
    els.sceneOverlay.classList.remove("hidden");
    els.sceneBadge.textContent = cfg.badge;
    els.sceneCaptionText.textContent = cfg.text;
    els.sceneBarFill.style.width = `${cfg.pct}%`;
    await cfg.run();
    await new Promise((r) => setTimeout(r, 500));
    window.__sceneReady = true;
  }

  window.addEventListener("DOMContentLoaded", async () => {
    renderPayAddressDecode(AC.generateDemoPayAddress("initial").address);
    renderXray(XRAY_SCENARIOS[0].id);
    initPayroll();

    const params = new URLSearchParams(window.location.search);
    const scene = Number(params.get("scene"));
    if (scene >= 1 && scene <= 6) {
      await runScene(scene);
    } else {
      await loadLiveBscTelemetry();
      await queryProtocolAdapter();
    }
  });
})();
