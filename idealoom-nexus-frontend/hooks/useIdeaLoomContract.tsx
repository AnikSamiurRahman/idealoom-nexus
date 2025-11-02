"use client";

import { useState, useEffect } from "react";
import { Contract } from "ethers";
import { useWallet } from "@/context/WalletContext";
import { IdeaLoomNexusABI } from "@/abi/IdeaLoomNexusABI";
import { IdeaLoomNexusAddresses, ChainId } from "@/abi/IdeaLoomNexusAddresses";

export function useIdeaLoomContract() {
  const { signer, chainId } = useWallet();
  const [contract, setContract] = useState<Contract | null>(null);

  useEffect(() => {
    if (!signer || !chainId) {
      setContract(null);
      return;
    }

    const chainIdKey = chainId.toString() as ChainId;
    const contractInfo = IdeaLoomNexusAddresses[chainIdKey];
    const contractAddress = contractInfo?.address;

    if (!contractAddress || (contractAddress as string) === "0x0000000000000000000000000000000000000000") {
      console.warn(`Contract not deployed on chain ${chainId}`);
      setContract(null);
      return;
    }

    const contractInstance = new Contract(
      contractAddress,
      IdeaLoomNexusABI.abi,
      signer
    );

    setContract(contractInstance);
  }, [signer, chainId]);

  return contract;
}

