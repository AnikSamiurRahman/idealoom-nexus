import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm, deployments } from "hardhat";
import { IdeaLoomNexus } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
  evaluator: HardhatEthersSigner;
};

describe("IdeaLoomNexusSepolia", function () {
  let signers: Signers;
  let contract: IdeaLoomNexus;
  let contractAddress: string;
  let step: number;
  let steps: number;

  function progress(message: string) {
    console.log(`${++step}/${steps} ${message}`);
  }

  before(async function () {
    if (fhevm.isMock) {
      console.warn(`This hardhat test suite can only run on Sepolia Testnet`);
      this.skip();
    }

    try {
      const deployment = await deployments.get("IdeaLoomNexus");
      contractAddress = deployment.address;
      contract = await ethers.getContractAt("IdeaLoomNexus", deployment.address);
    } catch (e) {
      (e as Error).message += ". Call 'npx hardhat deploy --network sepolia --tags IdeaLoomNexus'";
      throw e;
    }

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = {
      alice: ethSigners[0],
      bob: ethSigners[1],
      evaluator: ethSigners[2],
    };
  });

  beforeEach(async () => {
    step = 0;
    steps = 0;
  });

  it("should submit an idea and evaluate it on Sepolia", async function () {
    steps = 15;
    this.timeout(6 * 60000); // 6 minutes timeout

    // Grant evaluator role
    progress(`Granting evaluator role to ${signers.evaluator.address}...`);
    let tx = await contract.connect(signers.alice).grantEvaluatorRole(signers.evaluator.address);
    await tx.wait();
    
    const isEvaluator = await contract.isEvaluator(signers.evaluator.address);
    expect(isEvaluator).to.be.true;
    progress(`Evaluator role granted: ${isEvaluator}`);

    // Prepare encrypted idea inputs
    progress("Encrypting idea title...");
    const titleInput = await fhevm
      .createEncryptedInput(contractAddress, signers.bob.address)
      .add256(12345n)
      .encrypt();

    progress("Encrypting idea description...");
    const descInput = await fhevm
      .createEncryptedInput(contractAddress, signers.bob.address)
      .add256(67890n)
      .encrypt();

    progress("Encrypting idea category...");
    const categoryInput = await fhevm
      .createEncryptedInput(contractAddress, signers.bob.address)
      .add8(2)
      .encrypt();

    progress("Encrypting idea impact...");
    const impactInput = await fhevm
      .createEncryptedInput(contractAddress, signers.bob.address)
      .add16(85)
      .encrypt();

    progress("Encrypting idea resources...");
    const resourcesInput = await fhevm
      .createEncryptedInput(contractAddress, signers.bob.address)
      .add32(50000)
      .encrypt();

    progress("Encrypting idea timeline...");
    const timelineInput = await fhevm
      .createEncryptedInput(contractAddress, signers.bob.address)
      .add8(6)
      .encrypt();

    // Submit idea
    progress(`Submitting idea from ${signers.bob.address}...`);
    tx = await contract.connect(signers.bob).submitIdea(
      titleInput.handles[0],
      titleInput.inputProof,
      descInput.handles[0],
      descInput.inputProof,
      categoryInput.handles[0],
      categoryInput.inputProof,
      impactInput.handles[0],
      impactInput.inputProof,
      resourcesInput.handles[0],
      resourcesInput.inputProof,
      timelineInput.handles[0],
      timelineInput.inputProof
    );
    await tx.wait();

    const ideaCount = await contract.getIdeaCount();
    progress(`Idea submitted. Total ideas: ${ideaCount}`);

    const ideaId = Number(ideaCount) - 1;
    const idea = await contract.ideas(ideaId);
    expect(idea.submitter).to.equal(signers.bob.address);

    // Prepare evaluation inputs
    progress("Encrypting evaluation scores...");
    const innovationInput = await fhevm
      .createEncryptedInput(contractAddress, signers.evaluator.address)
      .add8(9)
      .encrypt();

    const feasibilityInput = await fhevm
      .createEncryptedInput(contractAddress, signers.evaluator.address)
      .add8(8)
      .encrypt();

    const impactScore = await fhevm
      .createEncryptedInput(contractAddress, signers.evaluator.address)
      .add8(9)
      .encrypt();

    const alignmentInput = await fhevm
      .createEncryptedInput(contractAddress, signers.evaluator.address)
      .add8(8)
      .encrypt();

    const scalabilityInput = await fhevm
      .createEncryptedInput(contractAddress, signers.evaluator.address)
      .add8(9)
      .encrypt();

    const feedbackInput = await fhevm
      .createEncryptedInput(contractAddress, signers.evaluator.address)
      .add256(99999n)
      .encrypt();

    // Submit evaluation
    progress(`Submitting evaluation from ${signers.evaluator.address}...`);
    tx = await contract.connect(signers.evaluator).submitEvaluation(
      ideaId,
      innovationInput.handles[0],
      innovationInput.inputProof,
      feasibilityInput.handles[0],
      feasibilityInput.inputProof,
      impactScore.handles[0],
      impactScore.inputProof,
      alignmentInput.handles[0],
      alignmentInput.inputProof,
      scalabilityInput.handles[0],
      scalabilityInput.inputProof,
      feedbackInput.handles[0],
      feedbackInput.inputProof
    );
    await tx.wait();

    const updatedIdea = await contract.ideas(ideaId);
    progress(`Evaluation submitted. Evaluation count: ${updatedIdea.evaluationCount}`);
    expect(updatedIdea.evaluationCount).to.equal(1);

    progress("Test completed successfully on Sepolia!");
  });

  it("should grant and check roles on Sepolia", async function () {
    steps = 4;
    this.timeout(2 * 60000);

    progress(`Checking if ${signers.alice.address} is admin...`);
    const isAdmin = await contract.isAdmin(signers.alice.address);
    expect(isAdmin).to.be.true;
    progress(`Admin check: ${isAdmin}`);

    progress(`Checking if ${signers.bob.address} is evaluator...`);
    const isBobEvaluator = await contract.isEvaluator(signers.bob.address);
    progress(`Bob evaluator status: ${isBobEvaluator}`);

    progress("Role checks completed!");
  });
});

