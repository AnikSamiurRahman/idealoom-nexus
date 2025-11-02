"use client";

import { Navigation } from "@/components/Navigation";
import { useWallet } from "@/context/WalletContext";
import { useIdeaLoomActions } from "@/hooks/useIdeaLoomActions";
import { useState, useEffect } from "react";

interface ArchiveStats {
  totalIdeas: number;
  totalEvaluations: number;
  evaluatedIdeas: number;
  revealedIdeas: number;
}

export default function ArchivePage() {
  const { isConnected, account } = useWallet();
  const { getAllIdeaIds, getIdeaDetails, isAdmin, isEvaluator, isReady } = useIdeaLoomActions();
  
  const [stats, setStats] = useState<ArchiveStats>({
    totalIdeas: 0,
    totalEvaluations: 0,
    evaluatedIdeas: 0,
    revealedIdeas: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    if (isConnected && account && isReady) {
      checkAccessAndLoadStats();
    } else if (!isConnected || !account) {
      setIsLoading(false);
    }
  }, [isConnected, account, isReady]);

  const checkAccessAndLoadStats = async () => {
    setIsLoading(true);
    try {
      // Check if user is admin or evaluator
      const [isAdminUser, isEvaluatorUser] = await Promise.all([
        isAdmin(),
        isEvaluator(),
      ]);

      const hasPermission = isAdminUser || isEvaluatorUser;
      setHasAccess(hasPermission);

      if (!hasPermission) {
        setIsLoading(false);
        return;
      }

      // Load statistics
      const allIds = await getAllIdeaIds();
      const totalIdeas = allIds.length;

      if (totalIdeas === 0) {
        setStats({
          totalIdeas: 0,
          totalEvaluations: 0,
          evaluatedIdeas: 0,
          revealedIdeas: 0,
        });
        setIsLoading(false);
        return;
      }

      let totalEvaluations = 0;
      let evaluatedIdeas = 0;
      let revealedIdeas = 0;

      await Promise.all(
        allIds.map(async (id: number) => {
          try {
            const details = await getIdeaDetails(id);
            totalEvaluations += details.evaluationCount;
            if (details.evaluationCount >= 3) {
              evaluatedIdeas++;
            }
            if (details.revealed) {
              revealedIdeas++;
            }
          } catch (err) {
            console.error("Failed to load idea", id, err);
          }
        })
      );

      setStats({
        totalIdeas,
        totalEvaluations,
        evaluatedIdeas,
        revealedIdeas,
      });
    } catch (err) {
      console.error("Failed to load archive stats:", err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-4xl font-bold mb-4">Innovation Archive</h1>
          <p className="text-gray-600 dark:text-gray-300">Please connect your wallet to access the archive.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">Innovation Archive</h1>
          <div className="flex justify-center items-center py-20">
            <div className="spinner w-12 h-12 border-4"></div>
            <span className="ml-4 text-lg">Loading archive...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">Innovation Archive</h1>
          
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🚫</div>
              <h2 className="text-2xl font-semibold mb-2">Access Restricted</h2>
              <p className="text-gray-600 dark:text-gray-300 mb-4">
                Only administrators and evaluators can access the innovation archive.
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Contact the administrator if you need access.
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
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">Innovation Archive</h1>
          <p className="text-gray-600 dark:text-gray-300 text-lg">
            Platform statistics and encrypted innovation metrics
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {/* Total Ideas */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-4xl">💡</div>
              <span className="text-sm text-gray-500 dark:text-gray-400 font-semibold">TOTAL</span>
            </div>
            <div className="text-3xl font-bold mb-1">{stats.totalIdeas}</div>
            <p className="text-sm text-gray-600 dark:text-gray-300">Ideas Submitted</p>
          </div>

          {/* Evaluated Ideas */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-4xl">✅</div>
              <span className="text-sm text-gray-500 dark:text-gray-400 font-semibold">EVALUATED</span>
            </div>
            <div className="text-3xl font-bold mb-1">{stats.evaluatedIdeas}</div>
            <p className="text-sm text-gray-600 dark:text-gray-300">Fully Evaluated</p>
            {stats.totalIdeas > 0 && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                {Math.round((stats.evaluatedIdeas / stats.totalIdeas) * 100)}% completion
              </p>
            )}
          </div>

          {/* Total Evaluations */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-4xl">📊</div>
              <span className="text-sm text-gray-500 dark:text-gray-400 font-semibold">REVIEWS</span>
            </div>
            <div className="text-3xl font-bold mb-1">{stats.totalEvaluations}</div>
            <p className="text-sm text-gray-600 dark:text-gray-300">Total Evaluations</p>
            {stats.totalIdeas > 0 && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                {(stats.totalEvaluations / stats.totalIdeas).toFixed(1)} avg per idea
              </p>
            )}
          </div>

          {/* Revealed Ideas */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-4xl">🏆</div>
              <span className="text-sm text-gray-500 dark:text-gray-400 font-semibold">FINALISTS</span>
            </div>
            <div className="text-3xl font-bold mb-1">{stats.revealedIdeas}</div>
            <p className="text-sm text-gray-600 dark:text-gray-300">Revealed Creators</p>
            {stats.totalIdeas > 0 && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                {Math.round((stats.revealedIdeas / stats.totalIdeas) * 100)}% revealed
              </p>
            )}
          </div>
        </div>

        {/* Information Cards */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border border-purple-200 dark:border-purple-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-3 text-purple-900 dark:text-purple-100">
              🔒 Privacy First
            </h3>
            <p className="text-purple-800 dark:text-purple-200 text-sm leading-relaxed">
              All idea submissions and evaluations are encrypted using FHEVM homomorphic encryption. 
              Only authorized users can decrypt specific data, and all scores are aggregated on encrypted values 
              to ensure complete anonymity during the evaluation process.
            </p>
          </div>

          <div className="bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-3 text-blue-900 dark:text-blue-100">
              📈 Unbiased Evaluation
            </h3>
            <p className="text-blue-800 dark:text-blue-200 text-sm leading-relaxed">
              Evaluators score ideas across five dimensions (Innovation, Feasibility, Impact, Alignment, Scalability) 
              without knowing the creator's identity. Homomorphic comparison determines shortlist eligibility 
              while maintaining complete confidentiality.
            </p>
          </div>

          <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200 dark:border-green-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-3 text-green-900 dark:text-green-100">
              🎯 Smart Shortlisting
            </h3>
            <p className="text-green-800 dark:text-green-200 text-sm leading-relaxed">
              Ideas that reach the required evaluation threshold are automatically flagged as shortlisted 
              through on-chain homomorphic comparison. Only creators of shortlisted ideas receive notification 
              and gain the option to reveal their identity.
            </p>
          </div>

          <div className="bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-3 text-amber-900 dark:text-amber-100">
              🌟 Innovation Recognition
            </h3>
            <p className="text-amber-800 dark:text-amber-200 text-sm leading-relaxed">
              Shortlisted creators can choose to reveal their identity to claim recognition for their innovation. 
              Revealed ideas are showcased publicly, celebrating both the creator and their contribution 
              while maintaining the privacy of other submissions.
            </p>
          </div>
        </div>

        {stats.totalIdeas === 0 && (
          <div className="mt-12 bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <div className="text-center py-8">
              <div className="text-6xl mb-4">📦</div>
              <h2 className="text-2xl font-semibold mb-2">No Data Yet</h2>
              <p className="text-gray-600 dark:text-gray-300">
                The innovation archive will populate as ideas are submitted and evaluated.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
