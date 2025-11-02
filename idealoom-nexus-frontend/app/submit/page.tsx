"use client";

import { Navigation } from "@/components/Navigation";
import { useWallet } from "@/context/WalletContext";
import { useIdeaLoomActions } from "@/hooks/useIdeaLoomActions";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SubmitPage() {
  const { isConnected, isFhevmInitialized } = useWallet();
  const { submitIdea, isLoading, error } = useIdeaLoomActions();
  const router = useRouter();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "",
    expectedImpact: "",
    resourceRequirements: "",
    timeline: "",
  });

  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");

    // Validation
    if (!formData.title || !formData.description || !formData.category) {
      alert("Please fill in all required fields");
      return;
    }

    if (!isFhevmInitialized) {
      alert("FHEVM not initialized. Please wait...");
      return;
    }

    try {
      console.log("Submitting idea...");
      const receipt = await submitIdea({
        title: formData.title,
        description: formData.description,
        category: parseInt(formData.category),
        expectedImpact: parseInt(formData.expectedImpact) || 50,
        resourceRequirements: parseInt(formData.resourceRequirements) || 10000,
        timeline: parseInt(formData.timeline) || 6,
      });

      setSuccessMessage("✅ Idea submitted successfully! Transaction: " + receipt?.hash);
      
      // Reset form
      setFormData({
        title: "",
        description: "",
        category: "",
        expectedImpact: "",
        resourceRequirements: "",
        timeline: "",
      });

      // Redirect after 2 seconds
      setTimeout(() => {
        router.push("/my-submissions");
      }, 2000);
    } catch (err: any) {
      console.error("Submission error:", err);
      alert("Failed to submit idea: " + (err.message || "Unknown error"));
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen">
        <Navigation />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-4xl font-bold mb-4">Submit Your Idea</h1>
          <p className="text-gray-600 dark:text-gray-300">Please connect your wallet to submit an idea.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navigation />
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-4xl font-bold mb-8">Submit Innovation Idea</h1>
          
          {!isFhevmInitialized && (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 mb-6">
              <p className="text-yellow-800 dark:text-yellow-200">
                ⏳ Initializing encryption system... Please wait.
              </p>
            </div>
          )}

          {successMessage && (
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 mb-6">
              <p className="text-green-800 dark:text-green-200">{successMessage}</p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
              <p className="text-red-800 dark:text-red-200">❌ {error}</p>
            </div>
          )}
          
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Enter your idea title"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                  maxLength={100}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">{formData.title.length}/100 characters</p>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Description *
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe your innovation idea in detail"
                  rows={8}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                  maxLength={2000}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">{formData.description.length}/2000 characters</p>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Category *
                </label>
                <select 
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                  required
                >
                  <option value="">Select category</option>
                  <option value="0">Product</option>
                  <option value="1">Process</option>
                  <option value="2">Service</option>
                  <option value="3">Technology</option>
                  <option value="4">Other</option>
                </select>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Expected Impact (%)
                  </label>
                  <input
                    type="number"
                    value={formData.expectedImpact}
                    onChange={(e) => setFormData({ ...formData, expectedImpact: e.target.value })}
                    placeholder="0-100"
                    min="0"
                    max="100"
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Timeline (months)
                  </label>
                  <select
                    value={formData.timeline}
                    onChange={(e) => setFormData({ ...formData, timeline: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                  >
                    <option value="">Select timeline</option>
                    <option value="3">1-3 months</option>
                    <option value="6">3-6 months</option>
                    <option value="9">6-12 months</option>
                    <option value="12">12+ months</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  Resource Requirements ($)
                </label>
                <input
                  type="number"
                  value={formData.resourceRequirements}
                  onChange={(e) => setFormData({ ...formData, resourceRequirements: e.target.value })}
                  placeholder="Estimated budget"
                  min="0"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary bg-white dark:bg-gray-700"
                />
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={isLoading || !isFhevmInitialized}
                  className="w-full gradient-cta px-6 py-4 rounded-lg font-semibold text-white hover:scale-105 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center">
                      <span className="spinner w-5 h-5 mr-2"></span>
                      Encrypting & Submitting...
                    </span>
                  ) : (
                    "🔒 Encrypt & Submit Idea"
                  )}
                </button>
              </div>

              <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                🔒 Your idea will be encrypted before submission. Your identity remains anonymous to evaluators.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

