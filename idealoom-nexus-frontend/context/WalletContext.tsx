"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { BrowserProvider, JsonRpcSigner } from "ethers";
import { useEip6963 } from "@/hooks/metamask/useEip6963";
import { useMetaMaskProvider } from "@/hooks/metamask/useMetaMaskProvider";
import { useFhevm } from "@/hooks/useFhevm";
import { EIP6963ProviderDetail, EIP1193Provider } from "@/hooks/metamask/Eip6963Types";

interface WalletContextType {
  // Connection state
  isConnected: boolean;
  account: string | null;
  chainId: number | null;
  
  // Providers
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
  eip1193Provider: EIP1193Provider | null;
  
  // Available wallets
  availableProviders: EIP6963ProviderDetail[];
  
  // FHEVM
  fhevm: any;
  isFhevmInitialized: boolean;
  
  // Actions
  connect: (providerDetail?: EIP6963ProviderDetail) => Promise<void>;
  disconnect: () => void;
  switchChain: (chainId: number) => Promise<void>;
  
  // Loading states
  isConnecting: boolean;
  isInitializing: boolean;
  error: Error | null;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  // State
  const [isConnected, setIsConnected] = useState(false);
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [reconnectAttempted, setReconnectAttempted] = useState(false);
  
  // Hooks
  const availableProviders = useEip6963();
  const { provider, signer, eip1193Provider, connectProvider, disconnectProvider, switchChain: switchProviderChain } = useMetaMaskProvider();
  const { fhevm, isInitialized: isFhevmInitialized, initialize: initializeFhevm } = useFhevm();

  // Load persisted wallet state (silent reconnect)
  useEffect(() => {
    // Only attempt reconnect once
    if (reconnectAttempted) {
      return;
    }

    // Timeout fallback: if no providers after 2 seconds, mark as attempted
    const timeout = setTimeout(() => {
      if (!reconnectAttempted) {
        console.log("⏱️ Provider detection timeout, skipping silent reconnect");
        setIsInitializing(false);
        setReconnectAttempted(true);
      }
    }, 2000);

    // Attempt reconnect once providers are available
    if (availableProviders.length > 0) {
      clearTimeout(timeout);
      
    const loadPersistedWallet = async () => {
      setIsInitializing(true);
      
      try {
        console.log("🔍 Checking for persisted wallet...");
        
        const connected = localStorage.getItem("wallet.connected");
        const lastConnectorId = localStorage.getItem("wallet.lastConnectorId");
        const lastConnectorRdns = localStorage.getItem("wallet.lastConnectorRdns");
        const lastConnectorName = localStorage.getItem("wallet.lastConnectorName");
        const lastAccounts = localStorage.getItem("wallet.lastAccounts");
        const lastChainId = localStorage.getItem("wallet.lastChainId");
        
        console.log("📦 localStorage state:", {
          connected,
          lastConnectorId,
          lastConnectorRdns,
          lastConnectorName,
          lastAccounts,
          lastChainId,
          availableProvidersCount: availableProviders.length
        });
        
        // Check for inconsistent state: other keys exist but connected is not "true"
        const hasWalletData = lastConnectorId || lastConnectorRdns || lastConnectorName;
        if (connected !== "true" && hasWalletData && lastAccounts && lastChainId) {
          console.warn("⚠️ Inconsistent state detected: wallet data exists but 'connected' flag is missing");
          console.log("🔧 Auto-repairing: setting wallet.connected = true");
          localStorage.setItem("wallet.connected", "true");
          // Continue with reconnect attempt
        } else if (connected !== "true" || !hasWalletData) {
          console.log("❌ No persisted wallet found - user needs to connect manually");
          return;
        }

        console.log("🔄 Attempting silent reconnect...");
        console.log("   Matching criteria:", { rdns: lastConnectorRdns, name: lastConnectorName, uuid: lastConnectorId });
        
        // Find the previously used provider using stable identifiers
        // Priority: rdns > name > uuid (fallback to first if all fail)
        let lastProvider = availableProviders.find((p) => 
          lastConnectorRdns && p.info.rdns === lastConnectorRdns
        );
        
        if (!lastProvider && lastConnectorName) {
          console.log("⚠️ UUID match failed, trying by name:", lastConnectorName);
          lastProvider = availableProviders.find((p) => p.info.name === lastConnectorName);
        }
        
        if (!lastProvider && lastConnectorId) {
          console.log("⚠️ Name match failed, trying by UUID:", lastConnectorId);
          lastProvider = availableProviders.find((p) => p.info.uuid === lastConnectorId);
        }
        
        if (!lastProvider && availableProviders.length > 0) {
          console.warn("⚠️ No exact match found, using first available provider as fallback");
          console.log("Available providers:", availableProviders.map(p => ({ 
            name: p.info.name, 
            rdns: p.info.rdns,
            uuid: p.info.uuid 
          })));
          lastProvider = availableProviders[0];
        }
        
        if (!lastProvider) {
          console.error("❌ No wallet providers available");
          localStorage.removeItem("wallet.connected");
          return;
        }

        console.log("✅ Found wallet provider:", {
          name: lastProvider.info.name,
          rdns: lastProvider.info.rdns,
          uuid: lastProvider.info.uuid
        });

        // Use eth_accounts (silent - no popup)
        const accounts = await lastProvider.provider.request({ 
          method: "eth_accounts", 
          params: [] 
        }) as string[];
        
        console.log("🔑 eth_accounts returned:", accounts);
        
        if (!accounts || accounts.length === 0) {
          console.log("❌ No authorized accounts found - wallet was disconnected");
          localStorage.removeItem("wallet.connected");
          return;
        }

        // Connect provider
        await connectProvider(lastProvider.provider);
        
        // Get chain ID
        const chainIdHex = await lastProvider.provider.request({ 
          method: "eth_chainId", 
          params: [] 
        }) as string;
        const chain = parseInt(chainIdHex, 16);

        // Update state
        setAccount(accounts[0]);
        setChainId(chain);
        setIsConnected(true);
        
        console.log("🔗 Initializing FHEVM for chain:", chain);
        
        // Initialize FHEVM (don't fail reconnect if FHEVM fails)
        try {
          await initializeFhevm(lastProvider.provider, chain);
          console.log("✅ FHEVM initialized");
        } catch (fhevmError) {
          console.warn("⚠️ FHEVM initialization failed, but wallet is connected:", fhevmError);
          // Don't clear wallet state - user can still use the app
        }
        
        console.log("✅ Silent reconnect successful:", accounts[0]);
      } catch (error) {
        console.error("❌ Silent reconnect failed:", error);
        // Clear wallet state on connection failure
        localStorage.removeItem("wallet.connected");
        localStorage.removeItem("wallet.lastConnectorId");
        localStorage.removeItem("wallet.lastConnectorRdns");
        localStorage.removeItem("wallet.lastConnectorName");
        setIsConnected(false);
        setAccount(null);
        setChainId(null);
      } finally {
        setIsInitializing(false);
        setReconnectAttempted(true);
      }
    };
      
      loadPersistedWallet();
    }

    return () => clearTimeout(timeout);
  }, [availableProviders, reconnectAttempted, connectProvider, initializeFhevm]);

  // Setup event listeners
  useEffect(() => {
    if (!eip1193Provider) return;

    const handleAccountsChanged = (accounts: string[]) => {
      console.log("accountsChanged:", accounts);
      if (accounts.length === 0) {
        disconnect();
      } else {
        setAccount(accounts[0]);
        localStorage.setItem("wallet.lastAccounts", JSON.stringify(accounts));
      }
    };

    const handleChainChanged = (chainIdHex: string) => {
      const newChainId = parseInt(chainIdHex, 16);
      console.log("chainChanged:", newChainId);
      setChainId(newChainId);
      localStorage.setItem("wallet.lastChainId", newChainId.toString());
      
      // Reinitialize FHEVM for new chain (errors will be caught, page reloads anyway)
      if (eip1193Provider) {
        initializeFhevm(eip1193Provider, newChainId).catch((err) => {
          console.warn("⚠️ FHEVM re-initialization failed on chain change:", err);
        });
      }
      
      // Reload page to ensure clean state
      window.location.reload();
    };

    const handleDisconnect = () => {
      console.log("disconnect event");
      disconnect();
    };

    eip1193Provider.on("accountsChanged", handleAccountsChanged);
    eip1193Provider.on("chainChanged", handleChainChanged);
    eip1193Provider.on("disconnect", handleDisconnect);

    return () => {
      eip1193Provider.removeListener("accountsChanged", handleAccountsChanged);
      eip1193Provider.removeListener("chainChanged", handleChainChanged);
      eip1193Provider.removeListener("disconnect", handleDisconnect);
    };
  }, [eip1193Provider, initializeFhevm]);

  const connect = useCallback(async (providerDetail?: EIP6963ProviderDetail) => {
    setIsConnecting(true);
    setError(null);

    try {
      // Use first available provider if none specified
      const targetProvider = providerDetail || availableProviders[0];
      
      if (!targetProvider) {
        throw new Error("No wallet provider found. Please install MetaMask.");
      }

      // Request accounts (shows wallet popup)
      const accounts = await targetProvider.provider.request({
        method: "eth_requestAccounts",
        params: [],
      });

      if (!accounts || accounts.length === 0) {
        throw new Error("No accounts returned from wallet");
      }

      // Connect provider
      await connectProvider(targetProvider.provider);

      // Get chain ID
      const chainIdHex = await targetProvider.provider.request({ method: "eth_chainId", params: [] });
      const chain = parseInt(chainIdHex, 16);

      // Update state
      setAccount(accounts[0]);
      setChainId(chain);
      setIsConnected(true);

      // Persist wallet state (atomic: all or nothing)
      console.log("💾 Saving wallet state to localStorage...");
      try {
        // Save all keys atomically
        // Use stable identifiers: rdns (most stable) > name > uuid (least stable)
        const walletState = {
          connected: "true",
          connectorId: targetProvider.info.uuid,
          connectorRdns: targetProvider.info.rdns,  // Stable reverse DNS
          connectorName: targetProvider.info.name,  // Stable name
          accounts: JSON.stringify(accounts),
          chainId: chain.toString()
        };
        
        localStorage.setItem("wallet.lastConnectorId", walletState.connectorId);
        localStorage.setItem("wallet.lastConnectorRdns", walletState.connectorRdns);
        localStorage.setItem("wallet.lastConnectorName", walletState.connectorName);
        localStorage.setItem("wallet.lastAccounts", walletState.accounts);
        localStorage.setItem("wallet.lastChainId", walletState.chainId);
        // Set 'connected' last to ensure other data is saved first
        localStorage.setItem("wallet.connected", walletState.connected);
        
        // Verify all keys saved correctly
        const verification = {
          connected: localStorage.getItem("wallet.connected"),
          connectorId: localStorage.getItem("wallet.lastConnectorId"),
          connectorRdns: localStorage.getItem("wallet.lastConnectorRdns"),
          connectorName: localStorage.getItem("wallet.lastConnectorName"),
          accounts: localStorage.getItem("wallet.lastAccounts"),
          chainId: localStorage.getItem("wallet.lastChainId")
        };
        
        console.log("✅ Wallet state saved:", verification);
        
        // Paranoid check: ensure 'connected' was actually saved
        if (verification.connected !== "true") {
          console.error("⚠️ WARNING: wallet.connected was not saved correctly! Retrying...");
          localStorage.setItem("wallet.connected", "true");
        }
      } catch (storageError) {
        console.error("❌ Failed to save to localStorage:", storageError);
        // If save fails, clear partial state to avoid inconsistency
        localStorage.removeItem("wallet.connected");
        localStorage.removeItem("wallet.lastConnectorId");
        localStorage.removeItem("wallet.lastConnectorRdns");
        localStorage.removeItem("wallet.lastConnectorName");
        localStorage.removeItem("wallet.lastAccounts");
        localStorage.removeItem("wallet.lastChainId");
      }

      // Initialize FHEVM (don't fail connection if FHEVM fails)
      try {
        await initializeFhevm(targetProvider.provider, chain);
        console.log("✅ FHEVM initialized");
      } catch (fhevmError) {
        console.warn("⚠️ FHEVM initialization failed, but wallet is connected:", fhevmError);
        // Don't throw - user can still use the app
      }

      console.log("✅ Wallet connected successfully:", accounts[0]);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.error("Failed to connect wallet:", error);
      setError(error);
      throw error;
    } finally {
      setIsConnecting(false);
    }
  }, [availableProviders, connectProvider, initializeFhevm]);

  const disconnect = useCallback(() => {
    console.log("🔌 Disconnecting wallet...");
    
    disconnectProvider();
    setIsConnected(false);
    setAccount(null);
    setChainId(null);

    // Clear persisted state
    localStorage.removeItem("wallet.connected");
    localStorage.removeItem("wallet.lastConnectorId");
    localStorage.removeItem("wallet.lastConnectorRdns");
    localStorage.removeItem("wallet.lastConnectorName");
    localStorage.removeItem("wallet.lastAccounts");
    localStorage.removeItem("wallet.lastChainId");

    console.log("✅ Wallet disconnected and localStorage cleared");
  }, [disconnectProvider]);

  const switchChain = useCallback(async (targetChainId: number) => {
    try {
      await switchProviderChain(targetChainId);
      setChainId(targetChainId);
      localStorage.setItem("wallet.lastChainId", targetChainId.toString());
    } catch (error) {
      console.error("Failed to switch chain:", error);
      throw error;
    }
  }, [switchProviderChain]);

  const value: WalletContextType = {
    isConnected,
    account,
    chainId,
    provider,
    signer,
    eip1193Provider,
    availableProviders,
    fhevm,
    isFhevmInitialized,
    connect,
    disconnect,
    switchChain,
    isConnecting,
    isInitializing,
    error,
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (context === undefined) {
    throw new Error("useWallet must be used within a WalletProvider");
  }
  return context;
}

