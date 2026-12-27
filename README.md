# AnomaLens — Live BNB Chain AnomaPay v2 Privacy Explorer, PayAddress Studio & Shielded Payroll Builder

Built for the **BNB Chain Privacy Hackathon 2027 — AnomaPay Track ("Onchain Privacy Made Easy")**.

**AnomaLens** demystifies shielded payments on BNB Smart Chain (`chainId: 56`) by combining **live read-only BNB Smart Chain Mainnet contract telemetry** against AnomaPay's production v2 contracts with an interactive **135-byte Base58 `PayAddress` cryptographic inspector**, a side-by-side **Public BSC vs. AnomaPay Shielded Privacy X-Ray**, and a **Shielded Payroll Batch & `@anomaorg/anoma-app-sdk v2.0.1` Code Exporter**.

## Live BNB Smart Chain (`chainId: 56`) Production Contracts Integrated
- **Anoma Protocol Adapter Proxy (`pa-evm` v2.0.2):** `0x96F77C57a9fD3C3bD9fa249dEd3D81335BFD053b`
- **AnomaPay ERC20 Forwarder Proxy (`anomapay-erc20-forwarder`):** `0x4902fDf89CaA9F5957892367FE6ef2fa65Daa607`
- **Canonical Permit2:** `0x000000000022D473030F116dDEE9F6B43aC78BA3`

## Core Modules
1. **Live BSC Shielded Telemetry & On-Chain Nullifier/Root Verifier:** Queries live BNB Smart Chain Mainnet RPC (`eth_blockNumber`, `eth_getCode`, EIP-1967 implementation slot via `eth_getStorageAt`, live BEP-20 `balanceOf` for USDT/USDC/FDUSD/WBNB shielded pools held in the ERC20 Forwarder, plus live `isNullifierContained(bytes32)` and `isCommitmentTreeRootHistorical(bytes32)` checks on `ProtocolAdapter`).
2. **135-Byte `PayAddress` Studio (`@anomaorg/anoma-app-sdk v2.0.1` Exact Spec):** Client-side Base58 encoder/decoder + unsigned big-endian CRC-32 checksum verifier dissecting all 4 cryptographic key segments (`33B authorityPk + 33B discoveryPk + 33B encryptionPk + 32B nullifierKeyCommitment + 4B CRC32 = 135 bytes`), plus 1-click typo simulation & Privacy-Safe Payment Request Card generator.
3. **Public BSC vs. AnomaPay Shielded Privacy X-Ray:** Interactive comparison across 4 real-world scenarios (Contractor Payroll, DAO Security Grant, OTC Stablecoin Settlement, Group Bill Split) visualizing exactly what BscScan leaks publicly vs. what AnomaPay shields via ARM Commitments, Nullifiers, encrypted `DiscoveryPayload`, ECDSA Delta Proofs, and RISC Zero Groth16 aggregation.
4. **Shielded Payroll Batch & SDK v2.0.1 Exporter:** Plans multi-recipient shielded payouts on BNB Chain, validates every recipient's 135-byte `PayAddress`, calculates `labelRef` bindings (`forwarderAddress + tokenAddress`), and exports runnable `@anomaorg/anoma-app-sdk v2.0.1` TypeScript snippets and JSON audit packages.

## Zero-Dependency Local Run
Simply open `index.html` in any modern browser or serve statically:
```bash
npx serve .
```
100% read-only client-side — never requests private keys, seed phrases, or wallet signatures.

## License
MIT License — see [LICENSE](./LICENSE).
