"use client";

import { Navigation } from "@/components/Navigation";
import { useWallet } from "@/context/WalletContext";
import { useIdeaLoomActions } from "@/hooks/useIdeaLoomActions";
import { useState, useEffect } from "react";
import { ethers } from "ethers";

export default function AdminPage() {
  const { isConnected, account } = useWallet();
  const { contract, isReady } = useIdeaLoomActions();
  
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [newEvaluatorAddress, setNewEvaluatorAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (isConnected && account && isReady && contract) {
      checkAdminRole();
    } else if (!isConnected || !account) {
      setIsLoading(false);
    }
  }, [isConnected, account, isReady, contract]);

  const checkAdminRole = async () => {
    setIsLoading(true);
    try {
      if (!contract || !account) return;
      
      const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";
      const hasRole = await contract.hasRole(DEFAULT_ADMIN_ROLE, account);
      setIsAdmin(hasRole);
    } catch (err) {
      console.error("Failed to check admin role:", err);
      setIsAdmin(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGrantEvaluator = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!ethers.isAddress(newEvaluatorAddress)) {
      setMessage({ type: "error", text: "Invalid Ethereum address" });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      if (!contract) throw new Error("Contract not initialized");

      // Check if already has role
      const EVALUATOR_ROLE = await contract.EVALUATOR_ROLE();
      const hasRole = await contract.hasRole(EVALUATOR_ROLE, newEvaluatorAddress);
      
      if (hasRole) {
        setMessage({ type: "error", text: "Address already has evaluator role" });
        setIsSubmitting(false);
        return;
      }

      const tx = await contract.grantEvaluatorRole(newEvaluatorAddress);
      console.log("⏳ Transaction sent:", tx.hash);
      
      await tx.wait();
      console.log("✅ Transaction confirmed");

      setMessage({ type: "success", text: `Successfully granted evaluator role to ${newEvaluatorAddress}` });
      setNewEvaluatorAddress("");
    } catch (err: any) {
      console.error("Failed to grant evaluator role:", err);
      setMessage({ type: "error", text: err.message || "Failed to grant evaluator role" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevokeEvaluator = async (address: string) => {
    if (!confirm(`Are you sure you want to revoke evaluator role from ${address}?`)) {
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      if (!contract) throw new Error("Contract not initialized");

      const tx = await contract.revokeEvaluatorRole(address);
      console.log("⏳ Transaction sent:", tx.hash);
      
      await tx.wait();
      console.log("✅ Transaction confirmed");

      setMessage({ type: "success", text: `Successfully revoked evaluator role from ${address}` });
    } catch (err: any) {
      console.error("Failed to revoke evaluator role:", err);
      setMessage({ type: "error", text: err.message || "Failed to revoke evaluator role" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-4xl font-bold mb-4">Admin Panel</h1>
          <p className="text-gray-600 dark:text-gray-300">Please connect your wallet to access the admin panel.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">Admin Panel</h1>
          <div className="flex justify-center items-center py-20">
            <div className="spinner w-12 h-12 border-4"></div>
            <span className="ml-4 text-lg">Checking permissions...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">Admin Panel</h1>
          
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🚫</div>
              <h2 className="text-2xl font-semibold mb-2">Access Denied</h2>
              <p className="text-gray-600 dark:text-gray-300 mb-4">
                You do not have administrator privileges.
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Only contract administrators can access this panel.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navigation />
      <div className="container mx-auto px-4 py-12">
        <h1 className="text-4xl font-bold mb-8">Admin Panel</h1>

        {/* Success/Error Message */}
        {message && (
          <div className={`mb-6 p-4 rounded-lg ${
            message.type === "success" 
              ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200"
              : "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200"
          }`}>
            {message.text}
          </div>
        )}

        <div className="grid gap-6">
          {/* Grant Evaluator Role */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">Grant Evaluator Role</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Add a new evaluator by entering their Ethereum address below.
            </p>

            <form onSubmit={handleGrantEvaluator} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Evaluator Address
                </label>
                <input
                  type="text"
                  value={newEvaluatorAddress}
                  onChange={(e) => setNewEvaluatorAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                  disabled={isSubmitting}
                  required
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Enter a valid Ethereum address (0x...)
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !newEvaluatorAddress}
                className="px-6 py-3 gradient-cta text-white rounded-lg font-semibold hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100"
              >
                {isSubmitting ? "Granting..." : "Grant Evaluator Role"}
              </button>
            </form>
          </div>

          {/* Quick Actions */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">Quick Actions</h2>
            <div className="grid gap-3">
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <div>
                  <h3 className="font-semibold">Current Account</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300 font-mono">
                    {account}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setNewEvaluatorAddress(account || "");
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors"
                >
                  Grant to Self
                </button>
              </div>

              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <p className="text-blue-800 dark:text-blue-200 text-sm">
                  💡 <strong>Tip:</strong> You can grant evaluator role to your current account to test the evaluation process.
                </p>
              </div>
            </div>
          </div>

          {/* Info Card */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">Administrator Information</h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <span className="text-2xl">👤</span>
                <div>
                  <p className="font-semibold">Evaluators</p>
                  <p className="text-gray-600 dark:text-gray-300">
                    Can evaluate submitted ideas and provide scores. Need at least 1 evaluator to trigger aggregation.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="text-2xl">🔐</span>
                <div>
                  <p className="font-semibold">Privacy</p>
                  <p className="text-gray-600 dark:text-gray-300">
                    All evaluation scores are encrypted on-chain. Only aggregated results are computed using homomorphic encryption.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="text-2xl">⚙️</span>
                <div>
                  <p className="font-semibold">Contract Address</p>
                  <p className="text-gray-600 dark:text-gray-300 font-mono text-xs break-all">
                    {contract ? "Loading..." : "Not connected"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


