"use client";

import { useState } from "react";
import { useWallet } from "@/context/WalletContext";
import { useIdeaLoomContract } from "./useIdeaLoomContract";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import type { GenericStringStorage } from "@/fhevm/GenericStringStorage";

interface SubmitIdeaParams {
  title: string;
  description: string;
  category: number;
  expectedImpact: number;
  resourceRequirements: number;
  timeline: number;
}

interface SubmitEvaluationParams {
  ideaId: number;
  innovation: number;
  feasibility: number;
  impact: number;
  alignment: number;
  scalability: number;
  feedback: string;
}

export function useIdeaLoomActions() {
  const { fhevm, account, signer } = useWallet();
  const contract = useIdeaLoomContract();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Use localStorage directly (it implements GenericStringStorage interface)
  const storage: GenericStringStorage = typeof window !== 'undefined' ? window.localStorage : {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };

  const submitIdea = async (params: SubmitIdeaParams) => {
    if (!contract || !fhevm || !account) {
      throw new Error("Not initialized");
    }

    setIsLoading(true);
    setError(null);

    try {
      const contractAddress = await contract.getAddress();

      console.log("📝 Submitting idea with title:", params.title);
      console.log("📝 Description:", params.description.substring(0, 50) + "...");

      // Encrypt category
      const categoryInput = fhevm.createEncryptedInput(contractAddress, account);
      categoryInput.add8(params.category);
      const categoryEncrypted = await categoryInput.encrypt();

      // Encrypt impact
      const impactInput = fhevm.createEncryptedInput(contractAddress, account);
      impactInput.add16(params.expectedImpact);
      const impactEncrypted = await impactInput.encrypt();

      // Encrypt resources
      const resourcesInput = fhevm.createEncryptedInput(contractAddress, account);
      resourcesInput.add32(params.resourceRequirements);
      const resourcesEncrypted = await resourcesInput.encrypt();

      // Encrypt timeline
      const timelineInput = fhevm.createEncryptedInput(contractAddress, account);
      timelineInput.add8(params.timeline);
      const timelineEncrypted = await timelineInput.encrypt();

      // Submit to contract (title and description as plaintext)
      const tx = await contract.submitIdea(
        params.title,
        params.description,
        categoryEncrypted.handles[0],
        categoryEncrypted.inputProof,
        impactEncrypted.handles[0],
        impactEncrypted.inputProof,
        resourcesEncrypted.handles[0],
        resourcesEncrypted.inputProof,
        timelineEncrypted.handles[0],
        timelineEncrypted.inputProof
      );

      console.log("✅ Transaction sent:", tx.hash);
      const receipt = await tx.wait();
      console.log("✅ Transaction confirmed:", receipt);

      return receipt;
    } catch (err: any) {
      console.error("❌ Failed to submit idea:", err);
      setError(err.message || "Failed to submit idea");
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const submitEvaluation = async (params: SubmitEvaluationParams) => {
    if (!contract || !fhevm || !account) {
      throw new Error("Not initialized");
    }

    setIsLoading(true);
    setError(null);

    try {
      // Double-check evaluator role before submitting
      const hasRole = await isEvaluator(account);
      if (!hasRole) {
        const errorMsg = "You do not have EVALUATOR_ROLE. Please ask an administrator to grant you the evaluator role via the Admin panel.";
        setError(errorMsg);
        throw new Error(errorMsg);
      }

      const contractAddress = await contract.getAddress();

      // Convert 0-100 scale to 0-10 scale (contract expects 0-10)
      // Clamp values to ensure they're in valid range
      const innovationScore = Math.max(0, Math.min(10, Math.round(params.innovation / 10)));
      const feasibilityScore = Math.max(0, Math.min(10, Math.round(params.feasibility / 10)));
      const impactScore = Math.max(0, Math.min(10, Math.round(params.impact / 10)));
      const alignmentScore = Math.max(0, Math.min(10, Math.round(params.alignment / 10)));
      const scalabilityScore = Math.max(0, Math.min(10, Math.round(params.scalability / 10)));

      console.log("📊 Converting scores from 0-100 to 0-10:", {
        innovation: `${params.innovation} → ${innovationScore}`,
        feasibility: `${params.feasibility} → ${feasibilityScore}`,
        impact: `${params.impact} → ${impactScore}`,
        alignment: `${params.alignment} → ${alignmentScore}`,
        scalability: `${params.scalability} → ${scalabilityScore}`,
      });

      // Encrypt all scores (0-10 range)
      const innovationInput = fhevm.createEncryptedInput(contractAddress, account);
      innovationInput.add8(innovationScore);
      const innovationEncrypted = await innovationInput.encrypt();

      const feasibilityInput = fhevm.createEncryptedInput(contractAddress, account);
      feasibilityInput.add8(feasibilityScore);
      const feasibilityEncrypted = await feasibilityInput.encrypt();

      const impactInput = fhevm.createEncryptedInput(contractAddress, account);
      impactInput.add8(impactScore);
      const impactEncrypted = await impactInput.encrypt();

      const alignmentInput = fhevm.createEncryptedInput(contractAddress, account);
      alignmentInput.add8(alignmentScore);
      const alignmentEncrypted = await alignmentInput.encrypt();

      const scalabilityInput = fhevm.createEncryptedInput(contractAddress, account);
      scalabilityInput.add8(scalabilityScore);
      const scalabilityEncrypted = await scalabilityInput.encrypt();

      // Encrypt feedback
      const feedbackInput = fhevm.createEncryptedInput(contractAddress, account);
      const feedbackValue = BigInt(params.feedback.charCodeAt(0) || 0);
      feedbackInput.add256(feedbackValue);
      const feedbackEncrypted = await feedbackInput.encrypt();

      // Submit evaluation
      const tx = await contract.submitEvaluation(
        params.ideaId,
        innovationEncrypted.handles[0],
        innovationEncrypted.inputProof,
        feasibilityEncrypted.handles[0],
        feasibilityEncrypted.inputProof,
        impactEncrypted.handles[0],
        impactEncrypted.inputProof,
        alignmentEncrypted.handles[0],
        alignmentEncrypted.inputProof,
        scalabilityEncrypted.handles[0],
        scalabilityEncrypted.inputProof,
        feedbackEncrypted.handles[0],
        feedbackEncrypted.inputProof
      );

      console.log("Evaluation transaction sent:", tx.hash);
      const receipt = await tx.wait();
      console.log("Evaluation confirmed:", receipt);

      // Check if we should trigger aggregation
      try {
        const idea = await contract.ideas(params.ideaId);
        const minRequired = await contract.minEvaluatorsRequired();
        const evalCount = Number(idea.evaluationCount);
        
        console.log(`📊 Idea #${params.ideaId}: ${evalCount}/${minRequired} evaluations`);
        
        if (evalCount >= Number(minRequired)) {
          // Check if already aggregated
          const scoreData = await contract.ideaScores(params.ideaId);
          if (!scoreData.finalized) {
            console.log("🔄 Triggering automatic aggregation...");
            
              // Get all evaluators for this idea by querying EvaluationSubmitted events
              try {
                const filter = contract.filters.EvaluationSubmitted(params.ideaId);
                const events = await contract.queryFilter(filter);
                const evaluatorAddresses = events
                  .map((e) => {
                    // Type guard for EventLog
                    if ('args' in e && e.args) {
                      return e.args.evaluator;
                    }
                    return null;
                  })
                  .filter((addr): addr is string => typeof addr === 'string' && addr !== null)
                  .filter((addr, index, self) => self.indexOf(addr) === index); // Remove duplicates
              
              console.log(`📋 Found ${evaluatorAddresses.length} evaluators:`, evaluatorAddresses);
              
              if (evaluatorAddresses.length === evalCount) {
                // Call aggregateScores
                console.log("⏳ Calling aggregateScores...");
                const aggregateTx = await contract.aggregateScores(params.ideaId, evaluatorAddresses);
                console.log("⏳ Aggregate transaction sent:", aggregateTx.hash);
                const aggregateReceipt = await aggregateTx.wait();
                console.log("✅ Scores aggregated successfully:", aggregateReceipt);
                
                // Check shortlist status after aggregation
                try {
                  const updatedIdea = await contract.ideas(params.ideaId);
                  const contractAddress = await contract.getAddress();
                  const isShortlisted = await checkIsShortlisted(params.ideaId, contractAddress);
                  console.log(`📊 Idea #${params.ideaId} shortlist status: ${isShortlisted ? '✅ SHORTLISTED' : '❌ Not Shortlisted'}`);
                } catch (shortlistErr) {
                  console.warn("Could not check shortlist status:", shortlistErr);
                }
              } else {
                console.warn(`⚠️ Evaluator count mismatch: found ${evaluatorAddresses.length}, expected ${evalCount}`);
                alert(`⚠️ Idea has enough evaluations, but evaluator count mismatch. Please call aggregateScores manually.`);
              }
            } catch (aggregateErr: any) {
              console.error("Failed to auto-aggregate scores:", aggregateErr);
              // Don't throw - evaluation was successful, aggregation can be done later
              alert(`✅ Evaluation submitted! However, automatic aggregation failed. Please call aggregateScores manually or try again later.`);
            }
          } else {
            console.log("✅ Scores already aggregated");
          }
        }
      } catch (err) {
        console.warn("Could not check aggregation status:", err);
      }

      return receipt;
    } catch (err: any) {
      console.error("Failed to submit evaluation:", err);
      
      // Decode common errors for better user experience
      let errorMessage = err.message || "Failed to submit evaluation";
      
      // Check for AccessControl error
      if (err.data?.data || err.reason) {
        const errorData = err.data?.data || err.reason;
        if (typeof errorData === 'string' && errorData.includes('0xe2517d3f')) {
          errorMessage = "Access Denied: You do not have EVALUATOR_ROLE. Please ask an administrator to grant you the evaluator role via the Admin panel (/admin).";
        } else if (errorData?.includes?.('Already evaluated')) {
          errorMessage = "You have already submitted an evaluation for this idea.";
        } else if (errorData?.includes?.('Cannot self-evaluate')) {
          errorMessage = "You cannot evaluate your own idea.";
        } else if (errorData?.includes?.('Invalid idea ID')) {
          errorMessage = "Invalid idea ID. The idea may not exist.";
        }
      }
      
      // Check error message for AccessControl
      if (err.message?.includes?.('AccessControl') || err.message?.includes?.('Unauthorized')) {
        errorMessage = "Access Denied: You do not have EVALUATOR_ROLE. Please ask an administrator to grant you the evaluator role via the Admin panel (/admin).";
      }
      
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const getUserSubmissions = async (userAddress?: string) => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const address = userAddress || account;
      if (!address) {
        throw new Error("No address provided");
      }

      const ideaIds = await contract.getUserSubmissions(address);
      return ideaIds.map((id: bigint) => Number(id));
    } catch (err: any) {
      console.error("Failed to get submissions:", err);
      throw err;
    }
  };

  const getIdeaDetails = async (ideaId: number) => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const idea = await contract.ideas(ideaId);
      return {
        title: idea.title, // Now plaintext
        description: idea.description, // Now plaintext
        encryptedCategory: idea.encryptedCategory,
        submitter: idea.submitter,
        submissionTime: Number(idea.submissionTime),
        evaluationCount: Number(idea.evaluationCount),
        isShortlisted: idea.isShortlisted,
        revealed: idea.revealed,
        revealedCreator: idea.revealedCreator,
      };
    } catch (err: any) {
      console.error("Failed to get idea details:", err);
      throw err;
    }
  };

  const checkIsShortlisted = async (ideaId: number, contractAddress: string) => {
    if (!fhevm || !account || !signer || !contract) {
      throw new Error("Not initialized");
    }

    try {
      // Check if scores have been aggregated first
      const scoreData = await contract.ideaScores(ideaId);
      if (!scoreData.finalized) {
        console.log(`📊 Idea #${ideaId}: Scores not aggregated yet, cannot check shortlist status`);
        return false; // Not shortlisted if not aggregated
      }

      const idea = await contract.ideas(ideaId);
      const isShortlistedHandle = idea.isShortlisted;
      
      // Load or create decryption signature
      const sig = await FhevmDecryptionSignature.loadOrSign(
        fhevm,
        [contractAddress],
        signer,
        storage
      );
      
      if (!sig) {
        console.error("Failed to get decryption signature");
        return false;
      }
      
      // Prepare handle
      let handleStr: string;
      if (typeof isShortlistedHandle === 'string') {
        handleStr = isShortlistedHandle;
      } else if (typeof isShortlistedHandle === 'bigint') {
        handleStr = '0x' + isShortlistedHandle.toString(16).padStart(64, '0');
      } else if (typeof isShortlistedHandle === 'number') {
        handleStr = '0x' + isShortlistedHandle.toString(16).padStart(64, '0');
      } else if (isShortlistedHandle instanceof Uint8Array) {
        handleStr = '0x' + Array.from(isShortlistedHandle).map(b => b.toString(16).padStart(2, '0')).join('');
      } else {
        console.warn("Unsupported handle type for isShortlisted");
        return false;
      }
      
      // Retry logic for Hardhat node event parsing errors
      let results: Record<string, bigint | boolean | string>;
      let retries = 3;
      let lastError: any = null;
      
      while (retries > 0) {
        try {
          results = await fhevm.userDecrypt(
            [{ handle: handleStr, contractAddress }],
            sig.privateKey,
            sig.publicKey,
            sig.signature,
            sig.contractAddresses,
            sig.userAddress,
            sig.startTimestamp,
            sig.durationDays
          );
          
          return Boolean(results[handleStr]);
        } catch (err: any) {
          lastError = err;
          
          // Check if it's the Hardhat event parsing error
          const isEventParsingError = 
            err?.message?.includes?.('Parse event') ||
            err?.message?.includes?.('backward order') ||
            err?.data?.message?.includes?.('Parse event') ||
            err?.data?.message?.includes?.('backward order');
          
          if (isEventParsingError && retries > 1) {
            console.warn(`⚠️ Hardhat event parsing error, retrying... (${retries - 1} attempts left)`);
            retries--;
            // Wait a bit before retrying
            await new Promise(resolve => setTimeout(resolve, 500));
            continue;
          }
          
          // Check if it's an authorization error
          const isAuthError = 
            err?.message?.includes?.('not authorized') ||
            err?.message?.includes?.('not authorized to user decrypt');
          
          if (isAuthError) {
            console.warn(`⚠️ Authorization error for idea #${ideaId}: User not authorized to decrypt isShortlisted`);
            console.warn("💡 This usually means aggregateScores hasn't been called yet, or authorization failed.");
            // Return false instead of throwing - not shortlisted if we can't decrypt
            return false;
          }
          
          // If not a retryable error, or out of retries, throw
          throw err;
        }
      }
      
      // Should not reach here, but just in case
      throw lastError;
    } catch (err: any) {
      console.error("Failed to check shortlist status:", err);
      
      // Log specific error details for debugging
      if (err?.message?.includes?.('Parse event') || err?.data?.message?.includes?.('Parse event')) {
        console.warn("💡 This is a known Hardhat node event parsing issue. Try restarting the Hardhat node.");
      } else if (err?.message?.includes?.('not authorized')) {
        console.warn("💡 Authorization error: Make sure aggregateScores has been called for this idea.");
        // Return false instead of throwing - not shortlisted if we can't decrypt
        return false;
      }
      
      return false;
    }
  };

  const revealIdentity = async (ideaId: number) => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }

    setIsLoading(true);
    setError(null);

    try {
      const tx = await contract.revealIdentity(ideaId);
      console.log("Reveal identity transaction sent:", tx.hash);
      const receipt = await tx.wait();
      console.log("Identity revealed:", receipt);
      return receipt;
    } catch (err: any) {
      console.error("Failed to reveal identity:", err);
      setError(err.message || "Failed to reveal identity");
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const getIdeaCount = async () => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const count = await contract.getIdeaCount();
      return Number(count);
    } catch (err: any) {
      console.error("Failed to get idea count:", err);
      return 0;
    }
  };

  const getAllIdeaIds = async () => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const ids = await contract.getAllIdeaIds();
      return ids.map((id: bigint) => Number(id));
    } catch (err: any) {
      console.error("Failed to get all idea IDs:", err);
      return [];
    }
  };

  const isEvaluator = async (address?: string) => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const addr = address || account;
      if (!addr) return false;
      
      return await contract.isEvaluator(addr);
    } catch (err: any) {
      console.error("Failed to check evaluator status:", err);
      return false;
    }
  };

  const isAdmin = async (address?: string) => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }

    try {
      const addr = address || account;
      if (!addr) return false;
      
      return await contract.isAdmin(addr);
    } catch (err: any) {
      console.error("Failed to check admin status:", err);
      return false;
    }
  };

  const getContractAddress = async (): Promise<string> => {
    if (!contract) {
      throw new Error("Contract not initialized");
    }
    return await contract.getAddress();
  };

  return {
    contract, // Expose contract for admin functions
    submitIdea,
    submitEvaluation,
    getUserSubmissions,
    getIdeaDetails,
    checkIsShortlisted,
    revealIdentity,
    getIdeaCount,
    getAllIdeaIds,
    isEvaluator,
    isAdmin,
    getContractAddress,
    isLoading,
    error,
    isReady: !!contract && !!fhevm, // Expose initialization status
  };
}

