"use client";

import { Navigation } from "@/components/Navigation";
import { useWallet } from "@/context/WalletContext";
import { useIdeaLoomActions } from "@/hooks/useIdeaLoomActions";
import { useState, useEffect } from "react";
import { formatTimestamp } from "@/lib/utils";

interface IdeaWithDetails {
  id: number;
  title: string;
  submissionTime: number;
  evaluationCount: number;
  isShortlisted: boolean | null;
  revealed: boolean;
  revealedCreator: string;
}

export default function MySubmissionsPage() {
  const { isConnected, account } = useWallet();
  const { getUserSubmissions, getIdeaDetails, checkIsShortlisted, revealIdentity, getContractAddress, isLoading: actionLoading, isReady } = useIdeaLoomActions();
  
  const [ideas, setIdeas] = useState<IdeaWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIdea, setSelectedIdea] = useState<IdeaWithDetails | null>(null);
  const [showRevealModal, setShowRevealModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [expandedIdeaId, setExpandedIdeaId] = useState<number | null>(null);

  useEffect(() => {
    if (isConnected && account && isReady) {
      loadSubmissions();
    } else if (!isConnected || !account) {
      setIsLoading(false);
      setIdeas([]);
    }
  }, [isConnected, account, isReady]);

  const loadSubmissions = async () => {
    setIsLoading(true);
    try {
      const ideaIds = await getUserSubmissions();
      console.log("User idea IDs:", ideaIds);

      if (ideaIds.length === 0) {
        setIdeas([]);
        return;
      }

      // Get contract address once
      const contractAddress = await getContractAddress();
      console.log("Contract address:", contractAddress);

      // Load details for each idea
      const ideasWithDetails = await Promise.all(
        ideaIds.map(async (id: number) => {
          try {
            const details = await getIdeaDetails(id);
            
            // Title is now plaintext - no decryption needed!
            const title = details.title || `Idea #${id}`;

            // Check shortlist status if aggregated
            let isShortlisted: boolean | null = null;
            if (details.evaluationCount >= 3) {
              try {
                isShortlisted = await checkIsShortlisted(id, contractAddress);
              } catch (err) {
                console.warn("Could not check shortlist status for idea", id);
              }
            }

            return {
              id,
              title,
              submissionTime: details.submissionTime,
              evaluationCount: details.evaluationCount,
              isShortlisted,
              revealed: details.revealed,
              revealedCreator: details.revealedCreator,
            };
          } catch (err) {
            console.error("Failed to load details for idea", id, err);
            return null;
          }
        })
      );

      setIdeas(ideasWithDetails.filter((idea): idea is IdeaWithDetails => idea !== null));
    } catch (err) {
      console.error("Failed to load submissions:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevealIdentity = async () => {
    if (!selectedIdea) return;

    try {
      await revealIdentity(selectedIdea.id);
      alert("✅ Identity revealed successfully!");
      setShowRevealModal(false);
      loadSubmissions(); // Reload to show updated status
    } catch (err: any) {
      alert("Failed to reveal identity: " + (err.message || "Unknown error"));
    }
  };

  const getStatusBadge = (idea: IdeaWithDetails) => {
    if (idea.revealed) {
      return <span className="px-3 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full text-sm font-semibold">Revealed</span>;
    }
    if (idea.isShortlisted === true) {
      return <span className="px-3 py-1 bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200 rounded-full text-sm font-semibold">✨ Shortlisted</span>;
    }
    if (idea.evaluationCount >= 3) {
      return <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full text-sm font-semibold">Evaluated</span>;
    }
    return <span className="px-3 py-1 bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-full text-sm font-semibold">Pending Evaluation</span>;
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-4xl font-bold mb-4">My Submissions</h1>
          <p className="text-gray-600 dark:text-gray-300">Please connect your wallet to view your submissions.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">My Submissions</h1>
          <div className="flex justify-center items-center py-20">
            <div className="spinner w-12 h-12 border-4"></div>
            <span className="ml-4 text-lg">Loading your submissions...</span>
          </div>
        </div>
      </div>
    );
  }

  if (ideas.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">My Submissions</h1>
          
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <div className="text-center py-12">
              <div className="text-6xl mb-4">💡</div>
              <h2 className="text-2xl font-semibold mb-2">No Submissions Yet</h2>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                You haven't submitted any ideas. Start innovating!
              </p>
              <a
                href="/submit"
                className="inline-block gradient-cta px-6 py-3 rounded-lg font-semibold text-white hover:scale-105 transition-transform"
              >
                Submit Your First Idea
              </a>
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
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-4xl font-bold">My Submissions</h1>
          <a
            href="/submit"
            className="gradient-cta px-6 py-3 rounded-lg font-semibold text-white hover:scale-105 transition-transform"
          >
            + Submit New Idea
          </a>
        </div>
        
        <div className="grid gap-6">
          {ideas.map((idea) => (
            <div key={idea.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-semibold mb-2">{idea.title}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Submitted: {formatTimestamp(idea.submissionTime)}
                  </p>
                </div>
                {getStatusBadge(idea)}
              </div>

              <div className="flex items-center gap-6 mb-4">
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Evaluations:</span>
                  <span className="ml-2 font-semibold">{idea.evaluationCount}/3</span>
                </div>
                {idea.revealed && (
                  <div className="text-sm text-green-600 dark:text-green-400">
                    ✅ Identity Revealed
                  </div>
                )}
              </div>

              {idea.isShortlisted && !idea.revealed && (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-4">
                  <p className="text-amber-800 dark:text-amber-200 font-semibold mb-2">
                    🎉 Congratulations! Your idea is shortlisted!
                  </p>
                  <p className="text-sm text-amber-700 dark:text-amber-300 mb-3">
                    You can now reveal your identity to claim credit for this innovation.
                  </p>
                  <button
                    onClick={() => {
                      setSelectedIdea(idea);
                      setShowRevealModal(true);
                    }}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold transition-colors"
                  >
                    Reveal My Identity
                  </button>
                </div>
              )}

              <div className="flex gap-3">
                <button 
                  onClick={() => setExpandedIdeaId(expandedIdeaId === idea.id ? null : idea.id)}
                  className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  {expandedIdeaId === idea.id ? "Hide Details" : "View Details"}
                </button>
              </div>

              {/* Expanded Details */}
              {expandedIdeaId === idea.id && (
                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <div className="grid gap-3 text-sm">
                    <div>
                      <span className="font-semibold text-gray-700 dark:text-gray-300">Idea ID:</span>
                      <span className="ml-2 text-gray-600 dark:text-gray-400">#{idea.id}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-gray-700 dark:text-gray-300">Submission Time:</span>
                      <span className="ml-2 text-gray-600 dark:text-gray-400">{formatTimestamp(idea.submissionTime)}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-gray-700 dark:text-gray-300">Evaluation Progress:</span>
                      <span className="ml-2 text-gray-600 dark:text-gray-400">{idea.evaluationCount} of 3 evaluations completed</span>
                    </div>
                    {idea.isShortlisted !== null && (
                      <div>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Shortlist Status:</span>
                        <span className={`ml-2 font-semibold ${idea.isShortlisted ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`}>
                          {idea.isShortlisted ? '✅ Shortlisted' : '❌ Not Shortlisted'}
                        </span>
                      </div>
                    )}
                    {idea.revealed && idea.revealedCreator && (
                      <div>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Creator Address:</span>
                        <span className="ml-2 text-gray-600 dark:text-gray-400 font-mono text-xs">
                          {idea.revealedCreator}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Reveal Identity Modal */}
      {showRevealModal && selectedIdea && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
            <h2 className="text-2xl font-bold mb-4">Reveal Your Identity?</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-4">
              This will publicly associate your wallet address with "{selectedIdea.title}".
            </p>
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 mb-6">
              <p className="text-yellow-800 dark:text-yellow-200 text-sm">
                ⚠️ <strong>This action cannot be undone.</strong> Your identity will be permanently linked to this idea.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowRevealModal(false)}
                className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRevealIdentity}
                disabled={actionLoading}
                className="flex-1 px-4 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50"
              >
                {actionLoading ? "Revealing..." : "Confirm Reveal"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

