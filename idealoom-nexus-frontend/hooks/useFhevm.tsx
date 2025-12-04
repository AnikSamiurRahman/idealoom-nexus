"use client";

import { useState, useRef, useCallback } from "react";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { createFhevmInstance } from "@/fhevm/fhevm";

interface UseFhevmReturn {
  fhevm: FhevmInstance | null;
  isInitialized: boolean;
  isLoading: boolean;
  error: Error | null;
  initialize: (provider: any, chainId: number) => Promise<void>;
}

export function useFhevm(): UseFhevmReturn {
  const [fhevm, setFhevm] = useState<FhevmInstance | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  // Use ref to track initialization attempts and prevent infinite loops
  // This prevents race conditions during concurrent initialization calls
  const initializingRef = useRef(false);
  const initializedChainRef = useRef<number | null>(null);

  const initialize = useCallback(async (provider: any, chainId: number) => {
    // Prevent concurrent initialization attempts
    if (initializingRef.current) {
      console.log("⏳ FHEVM initialization already in progress, skipping...");
      return;
    }
    
    // Skip if already initialized for this chain
    if (isInitialized && fhevm && initializedChainRef.current === chainId) {
      console.log("✅ FHEVM already initialized for chain:", chainId);
      return;
    }

    initializingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      let config: any = { chainId };
      
      // Production networks (Sepolia, etc.)
      if (chainId !== 31337) {
        console.log("📡 Configuring for production network (Sepolia)...");
        // v0.3.0: SDK handles metadata automatically, just provide chainId and gatewayUrl
        config.gatewayUrl = chainId === 11155111 ? "https://gateway.sepolia.zama.ai" : undefined;
        
        console.log("✅ Production config ready:", config);
      } else {
        // Mock mode: fetch mock metadata from Hardhat node
        // Use JsonRpcProvider directly to bypass MetaMask's RPC method filtering
        console.log("🧪 Fetching mock metadata for Hardhat node...");
        try {
          const { JsonRpcProvider } = await import("ethers");
          const directProvider = new JsonRpcProvider("http://localhost:8545");
          
          const mockMetadata = await directProvider.send("fhevm_relayer_metadata", []);
          
          if (mockMetadata && mockMetadata.ACLAddress && mockMetadata.InputVerifierAddress && mockMetadata.KMSVerifierAddress) {
            console.log("✅ Mock metadata fetched:", mockMetadata);
            config.mockMetadata = {
              ACLAddress: mockMetadata.ACLAddress,
              InputVerifierAddress: mockMetadata.InputVerifierAddress,
              KMSVerifierAddress: mockMetadata.KMSVerifierAddress,
            };
            config.rpcUrl = "http://localhost:8545"; // Hardhat default
          } else {
            throw new Error("Invalid mock metadata structure");
          }
        } catch (mockErr) {
          console.error("Failed to fetch mock metadata:", mockErr);
          throw new Error("Mock mode requires fhevm_relayer_metadata from Hardhat node. Make sure 'npx hardhat node' is running.");
        }
      }

      console.log("Initializing FHEVM with config:", config);

      const instance = await createFhevmInstance(config);

      setFhevm(instance);
      setIsInitialized(true);
      initializedChainRef.current = chainId;
      console.log("✅ FHEVM initialized successfully for chain:", chainId);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.error("❌ Failed to initialize FHEVM:", error.message || error);
      setError(error);
      // Don't throw - let the caller handle the error state
    } finally {
      setIsLoading(false);
      initializingRef.current = false;
    }
  }, []); // Empty deps - function is stable

  return {
    fhevm,
    isInitialized,
    isLoading,
    error,
    initialize,
  };
}

