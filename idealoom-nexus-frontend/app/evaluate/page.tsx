"use client";

import { Navigation } from "@/components/Navigation";
import { useWallet } from "@/context/WalletContext";
import { useIdeaLoomActions } from "@/hooks/useIdeaLoomActions";
import { useState, useEffect } from "react";
import { formatTimestamp } from "@/lib/utils";

interface IdeaToEvaluate {
  id: number;
  title: string;
  description: string;
  submissionTime: number;
  evaluationCount: number;
}

export default function EvaluatePage() {
  const { isConnected, account, isFhevmInitialized } = useWallet();
  const { getAllIdeaIds, getIdeaDetails, submitEvaluation, isEvaluator, isLoading: actionLoading, isReady } = useIdeaLoomActions();
  
  const [ideas, setIdeas] = useState<IdeaToEvaluate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [selectedIdea, setSelectedIdea] = useState<IdeaToEvaluate | null>(null);
  const [showEvalModal, setShowEvalModal] = useState(false);
  
  const [evalForm, setEvalForm] = useState({
    innovation: 50,
    feasibility: 50,
    impact: 50,
    alignment: 50,
    scalability: 50,
    feedback: "",
  });

  useEffect(() => {
    if (isConnected && account && isReady) {
      checkAuthAndLoadIdeas();
    } else if (!isConnected || !account) {
      setIsLoading(false);
    }
  }, [isConnected, account, isReady]);

  const checkAuthAndLoadIdeas = async () => {
    setIsLoading(true);
    try {
      const authorized = await isEvaluator();
      setIsAuthorized(authorized);

      if (!authorized) {
        setIsLoading(false);
        return;
      }

      const allIds = await getAllIdeaIds();
      console.log("All idea IDs:", allIds);

      if (allIds.length === 0) {
        setIdeas([]);
        setIsLoading(false);
        return;
      }

      // Filter ideas that need evaluation
      const ideasToEval = await Promise.all(
        allIds.map(async (id: number) => {
          try {
            const details = await getIdeaDetails(id);
            // Only show ideas that don't have enough evaluations yet
            if (details.evaluationCount < 3) {
              return {
                id,
                title: details.title || `Idea #${id}`,
                description: details.description || "No description provided.",
                submissionTime: details.submissionTime,
                evaluationCount: details.evaluationCount,
              };
            }
            return null;
          } catch (err) {
            console.error("Failed to load idea", id, err);
            return null;
          }
        })
      );

      setIdeas(ideasToEval.filter((idea): idea is IdeaToEvaluate => idea !== null));
    } catch (err) {
      console.error("Failed to load ideas:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEvaluate = (idea: IdeaToEvaluate) => {
    setSelectedIdea(idea);
    setEvalForm({
      innovation: 50,
      feasibility: 50,
      impact: 50,
      alignment: 50,
      scalability: 50,
      feedback: "",
    });
    setShowEvalModal(true);
  };

  const handleSubmitEvaluation = async () => {
    if (!selectedIdea) return;

    if (!isFhevmInitialized) {
      alert("FHEVM not initialized. Please wait...");
      return;
    }

    try {
      await submitEvaluation({
        ideaId: selectedIdea.id,
        innovation: evalForm.innovation,
        feasibility: evalForm.feasibility,
        impact: evalForm.impact,
        alignment: evalForm.alignment,
        scalability: evalForm.scalability,
        feedback: evalForm.feedback || "No feedback provided",
      });

      alert("✅ Evaluation submitted successfully!");
      setShowEvalModal(false);
      checkAuthAndLoadIdeas(); // Reload ideas
    } catch (err: any) {
      const errorMsg = err.message || "Unknown error";
      console.error("Evaluation submission error:", err);
      
      // Show detailed error with action suggestion
      if (errorMsg.includes("EVALUATOR_ROLE") || errorMsg.includes("Access Denied")) {
        alert(`❌ ${errorMsg}\n\n💡 Solution: Go to /admin page and grant evaluator role to your account (${account}).`);
      } else {
        alert("❌ Failed to submit evaluation: " + errorMsg);
      }
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-4xl font-bold mb-4">Evaluate Ideas</h1>
          <p className="text-gray-600 dark:text-gray-300">Please connect your wallet to evaluate ideas.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">Evaluate Ideas</h1>
          <div className="flex justify-center items-center py-20">
            <div className="spinner w-12 h-12 border-4"></div>
            <span className="ml-4 text-lg">Loading ideas...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">Evaluate Ideas</h1>
          
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🚫</div>
              <h2 className="text-2xl font-semibold mb-2">Not Authorized</h2>
              <p className="text-gray-600 dark:text-gray-300 mb-4">
                You are not registered as an evaluator.
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Contact the administrator to request evaluator access.
              </p>
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 max-w-md mx-auto">
                <p className="text-blue-800 dark:text-blue-200 text-sm">
                  💡 <strong>Tip:</strong> If you are an administrator, go to the{" "}
                  <a href="/admin" className="underline font-semibold hover:text-blue-600">
                    Admin Panel
                  </a>{" "}
                  to grant yourself the evaluator role.
                </p>
              </div>
            </div>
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
          <h1 className="text-4xl font-bold mb-8">Evaluate Ideas</h1>
          
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <div className="text-center py-12">
              <div className="text-6xl mb-4">✅</div>
              <h2 className="text-2xl font-semibold mb-2">All Caught Up!</h2>
              <p className="text-gray-600 dark:text-gray-300">
                There are no pending ideas to evaluate at this time.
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
        <h1 className="text-4xl font-bold mb-8">Evaluate Ideas</h1>

        {!isFhevmInitialized && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 mb-6">
            <p className="text-yellow-800 dark:text-yellow-200">
              ⏳ Initializing encryption system... Please wait.
            </p>
          </div>
        )}
        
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
                <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full text-sm font-semibold">
                  {idea.evaluationCount}/3 Evaluations
                </span>
              </div>

              <div className="mb-4">
                <p className="text-gray-700 dark:text-gray-200 leading-relaxed">
                  {idea.description}
                </p>
              </div>

              <button
                onClick={() => handleEvaluate(idea)}
                disabled={!isFhevmInitialized}
                className="px-6 py-3 gradient-cta text-white rounded-lg font-semibold hover:scale-105 transition-transform disabled:opacity-50"
              >
                Evaluate This Idea
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Evaluation Modal */}
      {showEvalModal && selectedIdea && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 overflow-y-auto p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl p-8 max-w-2xl w-full my-8">
            <h2 className="text-2xl font-bold mb-2">Evaluate: {selectedIdea.title}</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6 text-sm leading-relaxed">
              {selectedIdea.description}
            </p>
            
            <div className="space-y-6 mb-6">
              {/* Innovation */}
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Innovation (0-100): {evalForm.innovation} → Score: {Math.round(evalForm.innovation / 10)}/10
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={evalForm.innovation}
                  onChange={(e) => setEvalForm({ ...evalForm, innovation: parseInt(e.target.value) })}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Novelty and creativity of the idea (0-100 scale, converted to 0-10 for contract)</p>
              </div>

              {/* Feasibility */}
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Feasibility (0-100): {evalForm.feasibility} → Score: {Math.round(evalForm.feasibility / 10)}/10
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={evalForm.feasibility}
                  onChange={(e) => setEvalForm({ ...evalForm, feasibility: parseInt(e.target.value) })}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Practicality and ease of implementation (0-100 scale, converted to 0-10 for contract)</p>
              </div>

              {/* Impact */}
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Impact (0-100): {evalForm.impact} → Score: {Math.round(evalForm.impact / 10)}/10
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={evalForm.impact}
                  onChange={(e) => setEvalForm({ ...evalForm, impact: parseInt(e.target.value) })}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Expected business impact (0-100 scale, converted to 0-10 for contract)</p>
              </div>

              {/* Alignment */}
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Strategic Alignment (0-100): {evalForm.alignment} → Score: {Math.round(evalForm.alignment / 10)}/10
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={evalForm.alignment}
                  onChange={(e) => setEvalForm({ ...evalForm, alignment: parseInt(e.target.value) })}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Alignment with company strategy (0-100 scale, converted to 0-10 for contract)</p>
              </div>

              {/* Scalability */}
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Scalability (0-100): {evalForm.scalability} → Score: {Math.round(evalForm.scalability / 10)}/10
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={evalForm.scalability}
                  onChange={(e) => setEvalForm({ ...evalForm, scalability: parseInt(e.target.value) })}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Potential for scaling and growth (0-100 scale, converted to 0-10 for contract)</p>
              </div>

              {/* Feedback */}
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Feedback (Optional)
                </label>
                <textarea
                  value={evalForm.feedback}
                  onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })}
                  placeholder="Provide constructive feedback"
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                  maxLength={500}
                />
                <p className="text-xs text-gray-500 mt-1">{evalForm.feedback.length}/500 characters</p>
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6">
              <p className="text-blue-800 dark:text-blue-200 text-sm">
                🔒 Your evaluation will be encrypted on-chain. Scores remain confidential until aggregation.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowEvalModal(false)}
                className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitEvaluation}
                disabled={actionLoading || !isFhevmInitialized}
                className="flex-1 px-4 py-3 gradient-cta text-white rounded-lg font-semibold transition-colors disabled:opacity-50"
              >
                {actionLoading ? "Submitting..." : "Submit Evaluation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
