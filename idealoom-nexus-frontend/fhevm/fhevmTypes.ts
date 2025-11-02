/**
 * FHEVM Type Definitions
 */

export interface FhevmInstance {
  encrypt8(value: number): Promise<Uint8Array>;
  encrypt16(value: number): Promise<Uint8Array>;
  encrypt32(value: number): Promise<Uint8Array>;
  encrypt64(value: bigint): Promise<Uint8Array>;
  encrypt128(value: bigint): Promise<Uint8Array>;
  encrypt256(value: bigint | string): Promise<Uint8Array>;
  encryptAddress(address: string): Promise<Uint8Array>;
  encryptBool(value: boolean): Promise<Uint8Array>;
  
  userDecrypt(
    handles: Array<{ handle: string | Uint8Array; contractAddress: string }>,
    privateKey: string,
    publicKey: string,
    signature: string,
    contractAddresses: string[],
    userAddress: string,
    startTimestamp: number,
    durationDays: number
  ): Promise<Record<string, bigint | boolean | string>>;
  
  createEncryptedInput(
    contractAddress: string,
    userAddress: string
  ): EncryptedInput;
  
  getPublicKey(contractAddress: string): Promise<Uint8Array>;
  
  generateKeypair(): { publicKey: string; privateKey: string };
  
  createEIP712(
    publicKey: string,
    contractAddresses: string[],
    startTimestamp: number,
    durationDays: number
  ): EIP712Type;
}

export interface EncryptedInput {
  add8(value: number): EncryptedInput;
  add16(value: number): EncryptedInput;
  add32(value: number): EncryptedInput;
  add64(value: bigint): EncryptedInput;
  add128(value: bigint): EncryptedInput;
  add256(value: bigint): EncryptedInput;
  addAddress(address: string): EncryptedInput;
  addBool(value: boolean): EncryptedInput;
  encrypt(): Promise<{
    handles: Uint8Array[];
    inputProof: Uint8Array;
  }>;
}

export interface FhevmInstanceConfig {
  chainId: number;
  publicKey?: string;
  gatewayUrl?: string;
  aclAddress?: string;
  kmsVerifierAddress?: string;
}

export interface RelayerMetadata {
  aclAddress: string;
  kmsVerifierAddress: string;
  publicKey: string;
}

export interface EIP712Type {
  domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
  };
  types: {
    [key: string]: Array<{ name: string; type: string }>;
  };
  primaryType: string;
  message: Record<string, any>;
}

export interface FhevmDecryptionSignatureType {
  publicKey: string;
  privateKey: string;
  signature: string;
  startTimestamp: number;
  durationDays: number;
  userAddress: `0x${string}`;
  contractAddresses: `0x${string}`[];
  eip712: EIP712Type;
}

