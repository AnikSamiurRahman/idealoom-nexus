"use client";

import Link from "next/link";
import { useWallet } from "@/context/WalletContext";
import { truncateAddress } from "@/lib/utils";

export function Navigation() {
  const { isConnected, account, chainId, connect, disconnect, isConnecting, isInitializing, availableProviders } = useWallet();

  const handleConnect = async () => {
    try {
      await connect();
    } catch (error) {
      console.error("Failed to connect:", error);
    }
  };

  // Get human-readable chain name from chain ID
  const getChainName = (id: number | null) => {
    if (!id) return "";
    switch (id) {
      case 31337:
        return "Hardhat";
      case 11155111:
        return "Sepolia";
      default:
        return `Chain ${id}`;
    }
  };

  return (
    <nav className="bg-white dark:bg-gray-800 shadow-md">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2">
            <span className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              IdeaLoom Nexus
            </span>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-6">
            <Link href="/" className="hover:text-primary transition-colors">
              Home
            </Link>
            {isConnected && (
              <>
                <Link href="/submit" className="hover:text-primary transition-colors">
                  Submit Idea
                </Link>
                <Link href="/my-submissions" className="hover:text-primary transition-colors">
                  My Submissions
                </Link>
                <Link href="/evaluate" className="hover:text-primary transition-colors">
                  Evaluate
                </Link>
                <Link href="/showcase" className="hover:text-primary transition-colors">
                  Showcase
                </Link>
                <Link href="/archive" className="hover:text-primary transition-colors">
                  Archive
                </Link>
                <Link href="/admin" className="hover:text-primary transition-colors">
                  Admin
                </Link>
              </>
            )}
          </div>

          {/* Wallet Connection */}
          <div className="flex items-center space-x-4">
            {chainId && (
              <span className="hidden sm:inline-block px-3 py-1 text-sm bg-gray-100 dark:bg-gray-700 rounded-full">
                {getChainName(chainId)}
              </span>
            )}
            
            {isConnected && account ? (
              <div className="flex items-center space-x-2">
                <span className="px-4 py-2 bg-primary/10 text-primary rounded-lg font-mono text-sm">
                  {truncateAddress(account)}
                </span>
                <button
                  onClick={disconnect}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={handleConnect}
                disabled={isInitializing || isConnecting || availableProviders.length === 0}
                className="px-6 py-2 gradient-cta rounded-lg font-semibold text-white hover:scale-105 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isInitializing 
                  ? "Initializing..." 
                  : isConnecting 
                  ? "Connecting..." 
                  : availableProviders.length === 0 
                  ? "No Wallet" 
                  : "Connect Wallet"}
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

