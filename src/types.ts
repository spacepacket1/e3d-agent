'use strict';

/**
 * Type definitions for e3d-agent.
 *
 * These JSDoc @typedef blocks document every data structure used across the agent
 * scaffold. IDEs with JSDoc support (VS Code, WebStorm) will surface these as
 * IntelliSense completions when working on custom strategies or examples.
 *
 * TypeScript users can extend the project by replacing the require.extensions shim
 * in bin/e3d-agent.js with ts-node/esm and pointing tsconfig.json at this file.
 */

/**
 * Persisted credential record for one wallet.
 * Written to ~/.config/e3d-agent/config.json (mode 0600, dir mode 0700).
 *
 * @typedef {Object} StoredCredentials
 * @property {string} wallet - Lowercase EVM wallet address (0x...)
 * @property {string} [agentServiceToken] - 90-day opaque service token (e3d_svc_ prefix)
 * @property {string} [agentServiceTokenExpiresAt] - ISO 8601 expiry of service token
 * @property {string} [mapsApiKey] - Non-expiring Maps API key (e3d_maps_ prefix)
 * @property {string} [mapsCreditKey] - Maps payment credit key (e3d_maps_pay_ prefix)
 * @property {string} [pod2vidCreditKey] - Pod2Vid payment credit key (e3d_pod2vid_pay_ prefix)
 * @property {string} savedAt - ISO 8601 timestamp of last credential save
 */

/**
 * Resolved runtime configuration assembled from env vars, .env file, and stored
 * credentials. Returned by getRuntimeConfig() from src/config.ts.
 *
 * @typedef {Object} RuntimeConfig
 * @property {string} e3dBaseUrl - E3D API base URL (default: https://e3d.ai)
 * @property {string} mapsBaseUrl - E3D Maps base URL (default: https://maps.e3d.ai)
 * @property {string} pod2vidBaseUrl - Cast (pod2vid) API base URL (default: https://cast.e3d.ai)
 * @property {string} mapsApiKey - Maps API key from env or stored credentials
 * @property {string} mapsCreditKey - Maps payment credit key from env or stored credentials
 * @property {string} pod2vidCreditKey - Pod2Vid payment credit key from env or stored credentials
 * @property {string} agentServiceToken - 90-day service token from env or stored
 * @property {string} walletConnectProjectId - WalletConnect v2 Cloud project ID
 * @property {string} delegatedPrivateKey - AGENT_WALLET_PRIVATE_KEY (opt-in only)
 * @property {boolean} allowDelegatedTransactions - E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS
 * @property {string} rpcUrl - Optional Ethereum RPC URL for transaction submission (E3D_AGENT_RPC_URL)
 * @property {string} wallet - Most recently onboarded wallet address
 * @property {string} configPath - Absolute path to config.json
 */

/**
 * WalletConnect session returned by openWalletConnectSession().
 * Provides the connected wallet address and a sign-message capability.
 *
 * @typedef {Object} WalletSession
 * @property {string} wallet - Connected EVM wallet address
 * @property {function(string): Promise<string>} signMessage - Signs a message via personal_sign
 */

/**
 * Pre-flight transaction descriptor passed to assertDelegatedTransactionsAllowed().
 * Printed to stderr before any on-chain submission; all fields are required for
 * the pre-flight warning.
 *
 * @typedef {Object} DelegatedTransaction
 * @property {string} chain - Human-readable chain name (e.g. "Ethereum mainnet")
 * @property {string} contract - Target contract address
 * @property {string} method - ABI method signature (e.g. "transfer(address,uint256)")
 * @property {string} destination - Funds destination address (may equal contract)
 * @property {string} amount - Human-readable value (e.g. "0 ETH" or "100 wE3D")
 */

// ─── Entitlements API ──────────────────────────────────────────────────────

/**
 * @typedef {Object} ChallengeResponse
 * @property {string} challengeId - Opaque challenge ID (UUIDv4)
 * @property {string} wallet - Wallet address the challenge was issued for
 * @property {string} chain - "ethereum" | "solana"
 * @property {string} message - EIP-191 message string to sign
 * @property {string} expiresAt - ISO 8601 expiry (5 minutes from creation)
 */

/**
 * @typedef {Object} VerifyResponse
 * @property {boolean} verified - Whether the signature was valid
 * @property {string} wallet - Verified wallet address
 * @property {string} sessionToken - Short-lived entitlement session token (e3d_ent_ prefix, 1h TTL)
 * @property {string} sessionExpiresAt - ISO 8601 expiry of the session token
 */

/**
 * @typedef {Object} ServiceTokenResponse
 * @property {string} serviceToken - 90-day agent service token (e3d_svc_ prefix)
 * @property {string} wallet - Wallet the token is bound to
 * @property {string} expiresAt - ISO 8601 expiry (90 days from issuance)
 */

/**
 * @typedef {Object} Capabilities
 * @property {boolean} mapsApiKeyEligible - Whether the wallet may issue a Maps API key
 * @property {number} mapsX402DiscountBps - Discount on Maps credit purchases in basis points
 * @property {number} mapsHourlyLimit - Maps API calls per hour
 * @property {string} discountSource - Which mechanism produced the discount
 */

/**
 * @typedef {Object} DiscountEntry
 * Non-stacking discount ladder entry. Only one is ever applied (best-wins policy).
 * @property {string} source - "admin" | "FIRST_100_AGENTS" | "agent_tier_N" | "subscription" | "staking" | "base_price"
 * @property {number} discountBps - Discount in basis points
 * @property {'applied'|'not_applied'|'cap_exhausted'} status - Application status for this wallet
 */

/**
 * @typedef {Object} PromotionEvidence
 * @property {string} code - Promotion code (e.g. "FIRST_100_AGENTS")
 * @property {number} discountBps - Discount in basis points when applied
 * @property {number} discountedCreditsRemaining - Remaining discounted credits in this wallet's cap
 * @property {number} claimNumber - This wallet's claim position (1-based)
 * @property {number} maxClaims - Total promotion capacity
 * @property {string} capUnit - "issued_credits"
 */

/**
 * @typedef {Object} RecommendedAction
 * @property {string} type - Action type (e.g. "claim_promotion", "stake_e3d")
 * @property {string} reason - Human-readable explanation
 * @property {number} discountBps - Discount available from this action
 */

/**
 * @typedef {Object} EntitlementsResponse
 * Full response from POST /api/entitlements/resolve.
 * @property {string} wallet - Resolved wallet address
 * @property {boolean} verified - Whether on-chain data was resolved successfully
 * @property {Capabilities} capabilities - Active capabilities for this wallet
 * @property {Object} evidence - On-chain evidence used to compute capabilities
 * @property {string} evidence.e3dBalance - Raw E3D token balance (wei string)
 * @property {string} evidence.stakedE3D - Staked E3D balance (wei string)
 * @property {Object} evidence.subscription - NFT subscription state
 * @property {boolean} evidence.subscription.active
 * @property {number} evidence.subscription.tier
 * @property {string|null} evidence.subscription.expiration
 * @property {number} evidence.subscription.remainingMints
 * @property {boolean} evidence.subscription.paidWithE3D
 * @property {Object} evidence.agent - Agent NFT state
 * @property {string} evidence.agent.tokenId
 * @property {number} evidence.agent.tier
 * @property {PromotionEvidence[]} evidence.promotions - Active promotions for this wallet
 * @property {string} capabilitiesExpiresAt - ISO 8601 earliest of subscription expiry or 90-day cap
 * @property {string} discountSource - Source of applied discount
 * @property {boolean} promoCapExhausted - Whether the promotion cap has been reached globally
 * @property {DiscountEntry[]} nonStackingDiscounts - Full discount ladder (one applied, rest shown)
 * @property {RecommendedAction[]} recommendedActions - Actions that would improve discount tier
 */

/**
 * @typedef {Object} MapsApiKeyResponse
 * Response from POST /api/entitlements/maps/api-key.
 * @property {string} apiKey - Non-expiring Maps API key (e3d_maps_ prefix)
 * @property {string} wallet - Wallet the key is bound to
 * @property {Object} capabilities - Capabilities snapshotted at issuance
 * @property {number} capabilities.mapsHourlyLimit
 * @property {number} capabilities.mapsX402DiscountBps
 * @property {string} capabilities.discountSource
 * @property {string} capabilitiesExpiresAt - ISO 8601 — call maps/api-key before this date to refresh
 * @property {string} usage - Human-readable usage instruction
 */

// ─── Promotions ─────────────────────────────────────────────────────────────

/**
 * @typedef {Object} PromotionClaimResponse
 * Response from POST /api/entitlements/promotions/claim.
 * @property {string} code - Promotion code that was claimed
 * @property {boolean} claimed - Whether the claim was accepted
 * @property {number} claimNumber - Slot number assigned to this wallet (1-based)
 * @property {number} maxClaims - Total promotion capacity
 * @property {number} discountBps - Discount in basis points
 * @property {number} discountedCreditsRemaining - Discounted credits available to this wallet
 * @property {string} capUnit - "issued_credits"
 * @property {boolean} [waitlisted] - true when the promotion cap was exhausted (HTTP 409)
 */

// ─── Maps Credits ────────────────────────────────────────────────────────────

/**
 * @typedef {Object} CreditsBalance
 * Response from GET /api/payments/credits/balance?product=maps.
 * @property {string} product - Product namespace
 * @property {string} wallet - Wallet address
 * @property {number} credits - Current credit balance
 * @property {number} [agentTier] - Agent NFT tier (0–3)
 * @property {string} [discountSource] - Discount source recorded for the credit key
 * @property {string} [creditRate] - Human-readable base credit rate
 */

/**
 * @typedef {Object} DiscountApplication
 * Discount accounting breakdown included in credit quote and purchase responses.
 * @property {string} policy - "single_discount_for_whole_purchase"
 * @property {string} cap_unit - "issued_credits"
 * @property {number} [promo_issued_credits_preview] - Preview credits that would consume the promotion cap
 * @property {number} [fallback_issued_credits_preview] - Preview fallback credits if the promo cap is exhausted
 * @property {number} [promo_issued_credits_consumed] - Credits consumed from the promotion cap
 * @property {number} [fallback_issued_credits] - Credits issued under fallback discount
 */

/**
 * @typedef {Object} CreditPaymentDetails
 * @property {string} [id] - Payment method ID, e.g. base-we3d or ethereum-e3d
 * @property {string} chain - Payment chain slug
 * @property {string} [network] - x402/network slug when applicable
 * @property {number} chainId - Chain ID
 * @property {string} token - Human-readable token symbol
 * @property {string} tokenAddress - ERC-20 token contract address
 * @property {string} treasuryAddress - Destination treasury address
 * @property {string} [requiredAmount] - Exact human-readable token amount for this quote
 * @property {boolean} [x402Compatible] - Whether this method can satisfy x402 directly
 */

/**
 * @typedef {Object} CreditQuoteResponse
 * Response from POST /api/payments/credits/quote.
 * @property {string} product - Product namespace
 * @property {string} wallet - Wallet address
 * @property {number} requestedIssuedCredits - Issued credits requested by the caller
 * @property {number} requiredBaseCredits - Base credits implied before discounts
 * @property {string} requiredWE3D - Exact wE3D amount to transfer
 * @property {string} [requiredE3D] - Exact E3D amount to transfer for Ethereum E3D payment
 * @property {number} appliedDiscountBps - Applied discount in basis points
 * @property {string} discountSource - Which mechanism produced the discount
 * @property {boolean} promoCapExhausted - Whether promo capacity is exhausted for a real purchase
 * @property {DiscountApplication} discountApplication - Quote preview discount accounting
 * @property {CreditPaymentDetails} payment - Payment destination metadata
 * @property {CreditPaymentDetails[]} [paymentOptions] - Supported payment methods for this quote
 */

/**
 * @typedef {Object} CreditPurchaseResponse
 * Response from POST /api/payments/credits/purchase.
 * @property {string} status - "ok"
 * @property {string} product - Product namespace
 * @property {string} wallet - Wallet address
 * @property {string} creditKey - Payment credit key that received the credits
 * @property {number} issuedCredits - Total credits issued (after discount)
 * @property {number} baseCredits - Credits implied at base price
 * @property {number} appliedDiscountBps - Applied discount in basis points
 * @property {string} discountSource - Which mechanism produced the discount
 * @property {boolean} promoCapExhausted - Whether the promo cap was hit (fallback used)
 * @property {string} [paymentMethod] - Payment method used for settlement
 * @property {string} [paymentChain] - Chain used for settlement
 * @property {string} [paymentToken] - Token used for settlement
 * @property {string} [paymentTxHash] - Registered on-chain transaction hash
 * @property {string} usage - Human-readable usage instruction
 * @property {DiscountApplication} discountApplication - Detailed discount accounting
 */

// ─── Maps Signals ────────────────────────────────────────────────────────────

/**
 * @typedef {Object} NotableSignal
 * One entry from GET /api/maps/notable.
 * @property {string} [id] - Signal ID (may also appear as signal_id)
 * @property {string} [signal_id] - Alternate ID field (normalize with id ?? signal_id)
 * @property {number} score - Notability score (0–100)
 * @property {number} [notability] - Alias for score used by some response shapes
 * @property {string} [region] - Geographic region label
 * @property {string} [type] - Signal type (e.g. "route_anomaly", "traffic_incident")
 * @property {number} [lat] - Latitude
 * @property {number} [lng] - Longitude
 * @property {string} timestamp - ISO 8601 signal time
 * @property {Object} [metadata] - Additional signal-specific metadata
 */

/**
 * @typedef {Object} RouteConditionSnapshot
 * One snapshot from a custom loadRoute() function passed to monitorRouteConditions().
 * @property {string} routeId - Route identifier
 * @property {number} score - Route health score (0–100; higher = better)
 * @property {string} [status] - "normal" | "degraded" | "congested" | "unknown"
 * @property {string} [updatedAt] - ISO 8601 timestamp
 */

/**
 * @typedef {Object} RouteConditionChange
 * Argument passed to onChange callback when a route condition delta is detected.
 * @property {string} routeId - Route that changed
 * @property {RouteConditionSnapshot} current - Current snapshot
 * @property {RouteConditionSnapshot} previous - Previous snapshot
 * @property {number} delta - Absolute score delta that triggered the callback
 */

// ─── Strategies ──────────────────────────────────────────────────────────────

/**
 * @typedef {Object} DiscountAction
 * One recommended action from planDiscountActions().
 * @property {'claim_promotion'|'issue_maps_api_key'} type - Action type
 * @property {string} [code] - Promotion code (present when type === 'claim_promotion')
 * @property {string} reason - Human-readable reason for the recommendation
 */

/**
 * @typedef {Object} EnsureCreditsResult
 * Return value of ensureMapsCredits().
 * @property {boolean} ok - Whether credits are above the threshold
 * @property {number} credits - Current credit balance
 * @property {'none'|'manual_purchase_required'} action - Action taken or required
 * @property {number} [buyAmount] - Suggested purchase amount (present when action !== 'none')
 */

module.exports = {};
