import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

/**
 * Tutorial: Deploy and Interact Locally (--network localhost)
 * ===========================================================
 *
 * 1. From a separate terminal window:
 *   npx hardhat node
 *
 * 2. Deploy the IdeaLoomNexus contract
 *   npx hardhat --network localhost deploy --tags IdeaLoomNexus
 *
 * 3. Interact with the IdeaLoomNexus contract
 *   npx hardhat --network localhost idealoom:address
 *   npx hardhat --network localhost idealoom:grant-evaluator --evaluator 0x...
 *   npx hardhat --network localhost idealoom:idea-count
 *
 * Tutorial: Deploy and Interact on Sepolia (--network sepolia)
 * ===========================================================
 *
 * 1. Deploy the IdeaLoomNexus contract
 *   npx hardhat --network sepolia deploy --tags IdeaLoomNexus
 *
 * 2. Interact
 *   npx hardhat --network sepolia idealoom:address
 *   npx hardhat --network sepolia idealoom:grant-evaluator --evaluator 0x...
 */

task("idealoom:address", "Prints the IdeaLoomNexus address").setAction(
  async function (_taskArguments: TaskArguments, hre) {
    const { deployments } = hre;
    const ideaLoom = await deployments.get("IdeaLoomNexus");
    console.log("IdeaLoomNexus address:", ideaLoom.address);
  }
);

task("idealoom:idea-count", "Get the total number of ideas")
  .addOptionalParam("address", "Optionally specify the contract address")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("IdeaLoomNexus");
    
    console.log(`IdeaLoomNexus: ${deployment.address}`);

    const contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);
    const count = await contract.getIdeaCount();
    
    console.log(`Total ideas submitted: ${count}`);
  });

task("idealoom:grant-evaluator", "Grant evaluator role to an address")
  .addOptionalParam("address", "Optionally specify the contract address")
  .addParam("evaluator", "The address to grant evaluator role")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("IdeaLoomNexus");
    
    console.log(`IdeaLoomNexus: ${deployment.address}`);

    const signers = await ethers.getSigners();
    const contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);

    const tx = await contract.connect(signers[0]).grantEvaluatorRole(taskArguments.evaluator);
    console.log(`Wait for tx: ${tx.hash}...`);
    
    const receipt = await tx.wait();
    console.log(`tx: ${tx.hash} status=${receipt?.status}`);
    console.log(`Evaluator role granted to ${taskArguments.evaluator}`);
  });

task("idealoom:revoke-evaluator", "Revoke evaluator role from an address")
  .addOptionalParam("address", "Optionally specify the contract address")
  .addParam("evaluator", "The address to revoke evaluator role")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("IdeaLoomNexus");
    
    console.log(`IdeaLoomNexus: ${deployment.address}`);

    const signers = await ethers.getSigners();
    const contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);

    const tx = await contract.connect(signers[0]).revokeEvaluatorRole(taskArguments.evaluator);
    console.log(`Wait for tx: ${tx.hash}...`);
    
    const receipt = await tx.wait();
    console.log(`tx: ${tx.hash} status=${receipt?.status}`);
    console.log(`Evaluator role revoked from ${taskArguments.evaluator}`);
  });

task("idealoom:is-evaluator", "Check if address is evaluator")
  .addOptionalParam("address", "Optionally specify the contract address")
  .addParam("account", "The address to check")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("IdeaLoomNexus");
    
    console.log(`IdeaLoomNexus: ${deployment.address}`);

    const contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);
    const isEvaluator = await contract.isEvaluator(taskArguments.account);
    
    console.log(`${taskArguments.account} is evaluator: ${isEvaluator}`);
  });

task("idealoom:user-submissions", "Get user's submitted idea IDs")
  .addOptionalParam("address", "Optionally specify the contract address")
  .addParam("user", "The user address")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("IdeaLoomNexus");
    
    console.log(`IdeaLoomNexus: ${deployment.address}`);

    const contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);
    const submissions = await contract.getUserSubmissions(taskArguments.user);
    
    console.log(`User ${taskArguments.user} submitted ${submissions.length} ideas:`);
    submissions.forEach((id: bigint, index: number) => {
      console.log(`  ${index + 1}. Idea ID: ${id}`);
    });
  });

task("idealoom:idea-info", "Get idea metadata")
  .addOptionalParam("address", "Optionally specify the contract address")
  .addParam("ideaid", "The idea ID")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("IdeaLoomNexus");
    
    console.log(`IdeaLoomNexus: ${deployment.address}`);

    const contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);
    const idea = await contract.ideas(taskArguments.ideaid);
    
    console.log(`\nIdea #${taskArguments.ideaid}:`);
    console.log(`  Submitter: ${idea.submitter}`);
    console.log(`  Submission Time: ${new Date(Number(idea.submissionTime) * 1000).toISOString()}`);
    console.log(`  Evaluation Count: ${idea.evaluationCount}`);
    console.log(`  Revealed: ${idea.revealed}`);
    if (idea.revealed) {
      console.log(`  Revealed Creator: ${idea.revealedCreator}`);
    }
  });

task("idealoom:set-min-evaluators", "Set minimum evaluators required")
  .addOptionalParam("address", "Optionally specify the contract address")
  .addParam("min", "The minimum number of evaluators")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const min = parseInt(taskArguments.min);
    if (!Number.isInteger(min) || min <= 0) {
      throw new Error(`Argument --min must be a positive integer`);
    }

    const deployment = taskArguments.address
      ? { address: taskArguments.address }
      : await deployments.get("IdeaLoomNexus");
    
    console.log(`IdeaLoomNexus: ${deployment.address}`);

    const signers = await ethers.getSigners();
    const contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);

    const tx = await contract.connect(signers[0]).setMinEvaluators(min);
    console.log(`Wait for tx: ${tx.hash}...`);
    
    const receipt = await tx.wait();
    console.log(`tx: ${tx.hash} status=${receipt?.status}`);
    console.log(`Minimum evaluators set to ${min}`);
  });

