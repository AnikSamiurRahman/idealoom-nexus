/**
 * Dynamic Relayer SDK Loader
 * Loads @zama-fhe/relayer-sdk from CDN and injects into window
 */

export interface RelayerSDK {
  initSDK(options?: any): Promise<boolean>;
  createEncryptedInput(contractAddress: string, userAddress: string): any;
  encrypt8(value: number): Promise<Uint8Array>;
  encrypt16(value: number): Promise<Uint8Array>;
  encrypt32(value: number): Promise<Uint8Array>;
  encrypt64(value: bigint): Promise<Uint8Array>;
  encrypt128(value: bigint): Promise<Uint8Array>;
  encrypt256(value: bigint | string): Promise<Uint8Array>;
  userDecrypt(handle: string, contractAddress: string, userAddress: string): Promise<any>;
  getPublicKey(contractAddress: string): Promise<Uint8Array>;
  __initialized__?: boolean;
}

declare global {
  interface Window {
    relayerSDK?: RelayerSDK;
  }
}

export function isFhevmWindowType(win: Window): win is Window & { relayerSDK: RelayerSDK } {
  return typeof win.relayerSDK !== "undefined";
}

export class RelayerSDKLoader {
  private cdnUrl: string;
  private trace: (message: string) => void;

  constructor(options?: { cdnUrl?: string; trace?: (message: string) => void }) {
    this.cdnUrl = options?.cdnUrl || "https://cdn.zama.org/relayer-sdk-js/0.3.0-5/relayer-sdk-js.umd.cjs";
    this.trace = options?.trace || (() => {});
  }

  async load(): Promise<void> {
    if (isFhevmWindowType(window)) {
      this.trace("Relayer SDK already loaded");
      return;
    }

    this.trace(`Loading Relayer SDK from ${this.cdnUrl}`);

    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = this.cdnUrl;
      script.async = true;
      script.onload = () => {
        this.trace("Relayer SDK loaded successfully");
        
        // Check if SDK was injected
        if (isFhevmWindowType(window)) {
          resolve();
        } else {
          reject(new Error("Relayer SDK loaded but window.relayerSDK not found"));
        }
      };
      script.onerror = () => {
        reject(new Error(`Failed to load Relayer SDK from ${this.cdnUrl}`));
      };
      
      document.head.appendChild(script);
    });
  }
}

