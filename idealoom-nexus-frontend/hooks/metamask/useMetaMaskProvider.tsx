"use client";

import { useState, useEffect, useCallback } from "react";
import { BrowserProvider, JsonRpcSigner } from "ethers";
import { EIP1193Provider } from "./Eip6963Types";

interface UseMetaMaskProviderReturn {
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
  eip1193Provider: EIP1193Provider | null;
  connectProvider: (eip1193Provider: EIP1193Provider) => Promise<void>;
  disconnectProvider: () => void;
  switchChain: (chainId: number) => Promise<void>;
}

export function useMetaMaskProvider(): UseMetaMaskProviderReturn {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<JsonRpcSigner | null>(null);
  const [eip1193Provider, setEip1193Provider] = useState<EIP1193Provider | null>(null);

  const connectProvider = useCallback(async (injectedProvider: EIP1193Provider) => {
    try {
      const browserProvider = new BrowserProvider(injectedProvider);
      const signerInstance = await browserProvider.getSigner();

      setProvider(browserProvider);
      setSigner(signerInstance);
      setEip1193Provider(injectedProvider);

      console.log("✅ Provider connected");
    } catch (error) {
      console.error("Failed to connect provider:", error);
      throw error;
    }
  }, []);

  const disconnectProvider = useCallback(() => {
    setProvider(null);
    setSigner(null);
    setEip1193Provider(null);
    console.log("Disconnected provider");
  }, []);

  const switchChain = useCallback(async (chainId: number) => {
    if (!eip1193Provider) {
      throw new Error("No provider connected");
    }

    try {
      await eip1193Provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: `0x${chainId.toString(16)}` }],
      });
      console.log(`✅ Switched to chain ${chainId}`);
    } catch (error: any) {
      // Chain not added yet
      if (error.code === 4902) {
        throw new Error(`Chain ${chainId} not added to wallet`);
      }
      throw error;
    }
  }, [eip1193Provider]);

  return {
    provider,
    signer,
    eip1193Provider,
    connectProvider,
    disconnectProvider,
    switchChain,
  };
}

