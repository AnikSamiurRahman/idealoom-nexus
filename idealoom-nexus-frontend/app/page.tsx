"use client";

import { Navigation } from "@/components/Navigation";
import { useWallet } from "@/context/WalletContext";

export default function Home() {
  const { isConnected, connect, isConnecting, isInitializing, availableProviders } = useWallet();

  const handleConnect = async () => {
    try {
      await connect();
    } catch (error) {
      console.error("Failed to connect:", error);
    }
  };

  const handleGetStarted = () => {
    window.location.href = "/submit";
  };

  return (
    <div className="min-h-screen">
      <Navigation />
      
      {/* Hero Section */}
      <div className="hero-gradient text-white">
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            IdeaLoom Nexus
          </h1>
          <p className="text-xl md:text-2xl mb-8 text-purple-100">
            Empowering Innovation Through Privacy
          </p>
          <p className="text-lg mb-12 max-w-2xl mx-auto text-purple-50">
            Submit ideas anonymously, get fair evaluations, and reveal your identity only when shortlisted.
            Powered by Fully Homomorphic Encryption.
          </p>
          
          {isConnected ? (
            <button 
              onClick={handleGetStarted}
              className="gradient-cta px-8 py-4 rounded-lg text-lg font-semibold hover:scale-105 transition-transform shadow-lg"
            >
              Get Started →
            </button>
          ) : (
            <button 
              onClick={handleConnect}
              disabled={isInitializing || isConnecting || availableProviders.length === 0}
              className="gradient-cta px-8 py-4 rounded-lg text-lg font-semibold hover:scale-105 transition-transform shadow-lg disabled:opacity-50"
            >
              {isInitializing 
                ? "Initializing..." 
                : isConnecting 
                ? "Connecting..." 
                : availableProviders.length === 0
                ? "No Wallet Found"
                : "Connect Wallet to Get Started"}
            </button>
          )}
        </div>
      </div>

      {/* Value Proposition */}
      <div className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
            <div className="text-4xl mb-4">🔒</div>
            <h3 className="text-xl font-semibold mb-2">Anonymous Submission</h3>
            <p className="text-gray-600 dark:text-gray-300">
              Submit ideas without fear of bias. Your identity stays encrypted.
            </p>
          </div>
          <div className="p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
            <div className="text-4xl mb-4">⚖️</div>
            <h3 className="text-xl font-semibold mb-2">Fair Evaluation</h3>
            <p className="text-gray-600 dark:text-gray-300">
              Multiple reviewers score ideas blindly using encrypted criteria.
            </p>
          </div>
          <div className="p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
            <div className="text-4xl mb-4">🔢</div>
            <h3 className="text-xl font-semibold mb-2">Encrypted Ranking</h3>
            <p className="text-gray-600 dark:text-gray-300">
              Homomorphic computation ranks ideas without decrypting scores.
            </p>
          </div>
          <div className="p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
            <div className="text-4xl mb-4">✨</div>
            <h3 className="text-xl font-semibold mb-2">Selective Reveal</h3>
            <p className="text-gray-600 dark:text-gray-300">
              Only shortlisted creators can choose to reveal their identity.
            </p>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <div className="bg-gray-50 dark:bg-gray-900 py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
          <div className="flex flex-col md:flex-row items-center justify-center gap-4 md:gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-3">
                1
              </div>
              <p className="font-semibold">Connect Wallet</p>
            </div>
            <div className="text-primary text-2xl">→</div>
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-3">
                2
              </div>
              <p className="font-semibold">Submit Idea</p>
            </div>
            <div className="text-primary text-2xl">→</div>
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-3">
                3
              </div>
              <p className="font-semibold">Get Evaluated</p>
            </div>
            <div className="text-primary text-2xl">→</div>
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-3">
                4
              </div>
              <p className="font-semibold">Receive Notification</p>
            </div>
            <div className="text-primary text-2xl">→</div>
            <div className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-3">
                5
              </div>
              <p className="font-semibold">Reveal (Optional)</p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-800 text-white py-8">
        <div className="container mx-auto px-4 text-center">
          <p className="mb-4">Powered by Zama FHEVM</p>
          <div className="flex justify-center gap-6 text-sm">
            <a href="#" className="hover:text-primary">About</a>
            <a href="#" className="hover:text-primary">Documentation</a>
            <a href="#" className="hover:text-primary">GitHub</a>
            <a href="#" className="hover:text-primary">Privacy Policy</a>
          </div>
          <p className="mt-4 text-sm text-gray-400">
            © 2025 IdeaLoom Nexus. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

