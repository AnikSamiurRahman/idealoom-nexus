"use client";

import { Navigation } from "@/components/Navigation";
import { useIdeaLoomActions } from "@/hooks/useIdeaLoomActions";
import { useState, useEffect } from "react";
import { formatTimestamp, truncateAddress } from "@/lib/utils";

interface RevealedIdea {
  id: number;
  title: string;
  description: string;
  submissionTime: number;
  evaluationCount: number;
  revealedCreator: string;
}

export default function ShowcasePage() {
  const { getAllIdeaIds, getIdeaDetails, isReady } = useIdeaLoomActions();
  
  const [ideas, setIdeas] = useState<RevealedIdea[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedIdeaId, setExpandedIdeaId] = useState<number | null>(null);

  useEffect(() => {
    if (isReady) {
      loadShowcase();
    }
  }, [isReady]);

  const loadShowcase = async () => {
    setIsLoading(true);
    try {
      const allIds = await getAllIdeaIds();
      console.log("All idea IDs for showcase:", allIds);

      if (allIds.length === 0) {
        setIdeas([]);
        setIsLoading(false);
        return;
      }

      // Filter revealed ideas only
      const revealedIdeas = await Promise.all(
        allIds.map(async (id: number) => {
          try {
            const details = await getIdeaDetails(id);
            if (details.revealed && details.revealedCreator !== "0x0000000000000000000000000000000000000000") {
              return {
                id,
                title: details.title || `Idea #${id}`,
                description: details.description || "No description provided.",
                submissionTime: details.submissionTime,
                evaluationCount: details.evaluationCount,
                revealedCreator: details.revealedCreator,
              };
            }
            return null;
          } catch (err) {
            console.error("Failed to load idea", id, err);
            return null;
          }
        })
      );

      setIdeas(revealedIdeas.filter((idea): idea is RevealedIdea => idea !== null));
    } catch (err) {
      console.error("Failed to load showcase:", err);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-4xl font-bold mb-8">Innovation Showcase</h1>
          <div className="flex justify-center items-center py-20">
            <div className="spinner w-12 h-12 border-4"></div>
            <span className="ml-4 text-lg">Loading showcase...</span>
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
          <h1 className="text-4xl font-bold mb-8">Innovation Showcase</h1>
          
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🏆</div>
              <h2 className="text-2xl font-semibold mb-2">No Revealed Ideas Yet</h2>
              <p className="text-gray-600 dark:text-gray-300">
                Shortlisted creators haven't revealed their identities yet. Check back later!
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
          <h1 className="text-4xl font-bold mb-4">Innovation Showcase</h1>
          <p className="text-gray-600 dark:text-gray-300 text-lg">
            Celebrating our finalist ideas and their creators
          </p>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ideas.map((idea) => (
            <div key={idea.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 hover:shadow-2xl transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-semibold mb-2">{idea.title}</h3>
                  <span className="px-3 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded-full text-xs font-semibold">
                    🏆 Finalist
                  </span>
                </div>
              </div>

              {/* Description Preview */}
              <div className="mb-4">
                <p className="text-gray-600 dark:text-gray-300 text-sm line-clamp-3">
                  {idea.description}
                </p>
              </div>

              <div className="space-y-3 mb-4">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Creator</p>
                  <p className="font-mono text-sm font-semibold text-primary">
                    {truncateAddress(idea.revealedCreator)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Submitted</p>
                  <p className="text-sm font-semibold">{formatTimestamp(idea.submissionTime)}</p>
                </div>

                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Evaluations</p>
                  <p className="text-sm font-semibold">{idea.evaluationCount}</p>
                </div>
              </div>

              {/* Expanded Details */}
              {expandedIdeaId === idea.id && (
                <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <h4 className="text-sm font-semibold mb-2">Full Description</h4>
                  <p className="text-gray-700 dark:text-gray-200 text-sm leading-relaxed whitespace-pre-wrap">
                    {idea.description}
                  </p>
                  
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-600">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-gray-500 dark:text-gray-400">Idea ID</p>
                        <p className="font-semibold">#{idea.id}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 dark:text-gray-400">Full Address</p>
                        <p className="font-mono font-semibold break-all">{idea.revealedCreator}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <button 
                  onClick={() => setExpandedIdeaId(expandedIdeaId === idea.id ? null : idea.id)}
                  className="w-full px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg font-semibold transition-colors"
                >
                  {expandedIdeaId === idea.id ? "Hide Details" : "View Details"}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-2 text-blue-900 dark:text-blue-100">
            About the Showcase
          </h3>
          <p className="text-blue-800 dark:text-blue-200 text-sm">
            This showcase features finalist ideas whose creators have chosen to reveal their identities. 
            All ideas were evaluated anonymously using FHEVM homomorphic encryption technology, 
            ensuring unbiased assessment based solely on merit.
          </p>
        </div>
      </div>
    </div>
  );
}
