/**
 * FHEVM Mock Implementation for Local Development
 * Uses @fhevm/mock-utils for Hardhat node testing
 */

import { JsonRpcProvider, Contract } from "ethers";
import { FhevmInstance } from "../fhevmTypes";

export async function createFhevmMock(parameters: {
  rpcUrl: string;
  chainId: number;
  metadata: {
    ACLAddress: `0x${string}`;
    InputVerifierAddress: `0x${string}`;
    KMSVerifierAddress: `0x${string}`;
  };
}): Promise<FhevmInstance> {
  // Dynamically import mock-utils (client-side only)
  const { MockFhevmInstance } = await import("@fhevm/mock-utils");
  
  console.log("🔧 Creating FHEVM Mock instance using @fhevm/mock-utils v0.3.0 with config:", parameters);
  
  // Create provider
  const provider = new JsonRpcProvider(parameters.rpcUrl);
  
  // Query InputVerifier's EIP712 domain to get the correct verifying contract address
  const inputVerifierContract = new Contract(
    parameters.metadata.InputVerifierAddress,
    ["function eip712Domain() external view returns (bytes1, string, string, uint256, address, bytes32, uint256[])"],
    provider
  );
  
  try {
    const domain = await inputVerifierContract.eip712Domain();
    const verifyingContractAddressInputVerification = domain[4]; // index 4 is verifyingContract
    const domainChainId = Number(domain[3]); // index 3 is chainId
    
    console.log("🔍 InputVerifier EIP712 domain chainId:", domainChainId);
    console.log("🔍 InputVerifier EIP712 verifying contract:", verifyingContractAddressInputVerification);
    
    // Create mock FhevmInstance using the real mock-utils library (v0.3.0 API)
    const mockInstance = await MockFhevmInstance.create(
      provider, 
      provider, 
      {
        aclContractAddress: parameters.metadata.ACLAddress,
        chainId: parameters.chainId,
        gatewayChainId: domainChainId,
        inputVerifierContractAddress: parameters.metadata.InputVerifierAddress,
        kmsContractAddress: parameters.metadata.KMSVerifierAddress,
        verifyingContractAddressDecryption: "0x5ffdaAB0373E62E2ea2944776209aEf29E631A64",
        verifyingContractAddressInputVerification,
      },
      {
        // v0.3.0 requires 4th parameter: properties
        inputVerifierProperties: {},
        kmsVerifierProperties: {},
      }
    );
    
    console.log("✅ MockFhevmInstance v0.3.0 created successfully");
    
    // MockFhevmInstance already implements the correct FhevmInstance interface
    return mockInstance as any as FhevmInstance;
  } catch (err) {
    console.error("❌ Failed to create Mock FHEVM instance:", err);
    throw err;
  }
}

