/**
 * FHEVM Core Implementation
 * Handles FHEVM instance creation and encryption/decryption
 */

import { FhevmInstance, FhevmInstanceConfig, RelayerMetadata } from "./fhevmTypes";
import { RelayerSDKLoader, isFhevmWindowType } from "./RelayerLoader";

export class FhevmError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message);
    this.code = code;
    this.name = "FhevmError";
  }
}

/**
 * Check if running in mock mode (local Hardhat + mock-utils)
 * 
 * Mock mode is enabled when:
 * 1. chainId is 31337 (Hardhat local network)
 * 
 * Note: We don't check fhevm_relayer_metadata here because it's only
 * created AFTER mock initialization. ChainId 31337 is sufficient.
 * 
 * @param chainId - Optional chain ID to check, defaults to localStorage value
 * @returns true if running in mock mode
 */
export function isMockMode(chainId?: number): boolean {
  if (typeof window === "undefined") return false;
  
  // Use provided chainId or check localStorage
  const targetChainId = chainId ?? parseInt(localStorage.getItem("wallet.lastChainId") || "0");
  
  // ChainId 31337 is Hardhat's default local network
  return targetChainId === 31337;
}

/**
 * Initialize FHEVM for production (Sepolia with Relayer SDK)
 */
async function initializeProductionFhevm(config: FhevmInstanceConfig): Promise<FhevmInstance> {
  // Load Relayer SDK from CDN
  const loader = new RelayerSDKLoader({ trace: console.log });
  await loader.load();

  if (!isFhevmWindowType(window)) {
    throw new FhevmError("RELAYER_SDK_NOT_LOADED", "Relayer SDK failed to load");
  }

  // Initialize SDK
  const initialized = await window.relayerSDK.initSDK({
    chainId: config.chainId,
    publicKey: config.publicKey,
    gatewayUrl: config.gatewayUrl,
    aclAddress: config.aclAddress,
    kmsVerifierAddress: config.kmsVerifierAddress,
  });

  if (!initialized) {
    throw new FhevmError("SDK_INIT_FAILED", "Failed to initialize Relayer SDK");
  }

  window.relayerSDK.__initialized__ = true;

  // Return wrapper instance
  return createFhevmInstanceWrapper(window.relayerSDK);
}

/**
 * Initialize FHEVM for development (Local Hardhat with mock-utils)
 */
async function initializeMockFhevm(config: FhevmInstanceConfig & { 
  rpcUrl: string;
  mockMetadata: {
    ACLAddress: `0x${string}`;
    InputVerifierAddress: `0x${string}`;
    KMSVerifierAddress: `0x${string}`;
  };
}): Promise<FhevmInstance> {
  // Dynamically import mock-utils (client-side only)
  const { createFhevmMock } = await import("./mock/fhevmMock");
  return createFhevmMock({
    rpcUrl: config.rpcUrl,
    chainId: config.chainId,
    metadata: config.mockMetadata,
  });
}

/**
 * Create FHEVM instance based on environment
 */
export async function createFhevmInstance(config: FhevmInstanceConfig & { 
  rpcUrl?: string;
  mockMetadata?: {
    ACLAddress: `0x${string}`;
    InputVerifierAddress: `0x${string}`;
    KMSVerifierAddress: `0x${string}`;
  };
}): Promise<FhevmInstance> {
  // Check if we should use mock mode based on chainId
  if (isMockMode(config.chainId)) {
    console.log("🧪 Using FHEVM Mock (Local Development) for chainId:", config.chainId);
    
    if (!config.rpcUrl || !config.mockMetadata) {
      throw new FhevmError(
        "MOCK_CONFIG_MISSING",
        "Mock mode requires rpcUrl and mockMetadata"
      );
    }
    
    return initializeMockFhevm({
      ...config,
      rpcUrl: config.rpcUrl,
      mockMetadata: config.mockMetadata,
    });
  }

  console.log("🌐 Using FHEVM Relayer SDK (Production) for chainId:", config.chainId);
  return initializeProductionFhevm(config);
}

/**
 * Wrap Relayer SDK into standardized FHEVM instance interface
 */
function createFhevmInstanceWrapper(sdk: any): FhevmInstance {
  return {
    async encrypt8(value: number): Promise<Uint8Array> {
      return sdk.encrypt8(value);
    },
    async encrypt16(value: number): Promise<Uint8Array> {
      return sdk.encrypt16(value);
    },
    async encrypt32(value: number): Promise<Uint8Array> {
      return sdk.encrypt32(value);
    },
    async encrypt64(value: bigint): Promise<Uint8Array> {
      return sdk.encrypt64(value);
    },
    async encrypt128(value: bigint): Promise<Uint8Array> {
      return sdk.encrypt128(value);
    },
    async encrypt256(value: bigint | string): Promise<Uint8Array> {
      const bigintValue = typeof value === "string" ? BigInt(value) : value;
      return sdk.encrypt256(bigintValue);
    },
    async encryptAddress(address: string): Promise<Uint8Array> {
      return sdk.encryptAddress(address);
    },
    async encryptBool(value: boolean): Promise<Uint8Array> {
      return sdk.encryptBool(value);
    },
    async userDecrypt(
      handles: Array<{ handle: string | Uint8Array; contractAddress: string }>,
      privateKey: string,
      publicKey: string,
      signature: string,
      contractAddresses: string[],
      userAddress: string,
      startTimestamp: number,
      durationDays: number
    ): Promise<Record<string, bigint | boolean | string>> {
      return sdk.userDecrypt(
        handles,
        privateKey,
        publicKey,
        signature,
        contractAddresses,
        userAddress,
        startTimestamp,
        durationDays
      );
    },
    generateKeypair() {
      return sdk.generateKeypair();
    },
    createEIP712(
      publicKey: string,
      contractAddresses: string[],
      startTimestamp: number,
      durationDays: number
    ) {
      return sdk.createEIP712(publicKey, contractAddresses, startTimestamp, durationDays);
    },
    createEncryptedInput(contractAddress: string, userAddress: string) {
      return sdk.createEncryptedInput(contractAddress, userAddress);
    },
    async getPublicKey(contractAddress: string): Promise<Uint8Array> {
      return sdk.getPublicKey(contractAddress);
    },
  };
}

/**
 * Get relayer metadata from provider
 */
export async function getRelayerMetadata(provider: any): Promise<RelayerMetadata | null> {
  try {
    const metadata = await provider.request({
      method: "fhevm_relayerMetadata",
      params: [],
    });
    
    if (metadata && metadata.aclAddress && metadata.kmsVerifierAddress && metadata.publicKey) {
      return {
        aclAddress: metadata.aclAddress,
        kmsVerifierAddress: metadata.kmsVerifierAddress,
        publicKey: metadata.publicKey,
      };
    }
  } catch (error) {
    console.warn("Failed to fetch relayer metadata:", error);
  }
  
  return null;
}

/**
 * Store relayer metadata in localStorage
 */
export function storeRelayerMetadata(metadata: RelayerMetadata): void {
  localStorage.setItem("fhevm_relayer_metadata", JSON.stringify(metadata));
}

/**
 * Load relayer metadata from localStorage
 */
export function loadRelayerMetadata(): RelayerMetadata | null {
  const stored = localStorage.getItem("fhevm_relayer_metadata");
  if (!stored) return null;
  
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

