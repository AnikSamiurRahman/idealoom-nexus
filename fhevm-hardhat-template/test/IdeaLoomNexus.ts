import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { IdeaLoomNexus, IdeaLoomNexus__factory } from "../types";
import { expect } from "chai";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
  charlie: HardhatEthersSigner;
  evaluator1: HardhatEthersSigner;
  evaluator2: HardhatEthersSigner;
  evaluator3: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("IdeaLoomNexus")) as IdeaLoomNexus__factory;
  const contract = (await factory.deploy()) as IdeaLoomNexus;
  const contractAddress = await contract.getAddress();

  return { contract, contractAddress };
}

describe("IdeaLoomNexus", function () {
  let signers: Signers;
  let contract: IdeaLoomNexus;
  let contractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = {
      deployer: ethSigners[0],
      alice: ethSigners[1],
      bob: ethSigners[2],
      charlie: ethSigners[3],
      evaluator1: ethSigners[4],
      evaluator2: ethSigners[5],
      evaluator3: ethSigners[6],
    };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ contract, contractAddress } = await deployFixture());
  });

  describe("Deployment", function () {
    it("should set deployer as admin", async function () {
      const isAdmin = await contract.isAdmin(signers.deployer.address);
      expect(isAdmin).to.be.true;
    });

    it("should initialize with zero ideas", async function () {
      const ideaCount = await contract.getIdeaCount();
      expect(ideaCount).to.equal(0);
    });

    it("should set default minimum evaluators to 3", async function () {
      const minEvaluators = await contract.minEvaluatorsRequired();
      expect(minEvaluators).to.equal(3);
    });
  });

  describe("Role Management", function () {
    it("admin can grant evaluator role", async function () {
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator1.address);
      const isEvaluator = await contract.isEvaluator(signers.evaluator1.address);
      expect(isEvaluator).to.be.true;
    });

    it("admin can revoke evaluator role", async function () {
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator1.address);
      await contract.connect(signers.deployer).revokeEvaluatorRole(signers.evaluator1.address);
      const isEvaluator = await contract.isEvaluator(signers.evaluator1.address);
      expect(isEvaluator).to.be.false;
    });

    it("non-admin cannot grant evaluator role", async function () {
      await expect(
        contract.connect(signers.alice).grantEvaluatorRole(signers.bob.address)
      ).to.be.reverted;
    });
  });

  describe("Idea Submission", function () {
    it("alice can submit an encrypted idea", async function () {
      // Prepare encrypted inputs
      const encryptedInputs = await fhevm.createEncryptedInput(contractAddress, signers.alice.address);
      
      // Title (simulated as euint256)
      encryptedInputs.add256(12345n);
      const titleInput = await encryptedInputs.encrypt();
      
      // Description
      const descInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address)
        .add256(67890n)
        .encrypt();
      
      // Category (0-255)
      const categoryInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address)
        .add8(2) // Technology category
        .encrypt();
      
      // Impact
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address)
        .add16(85) // High impact
        .encrypt();
      
      // Resources
      const resourcesInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address)
        .add32(50000) // Resource estimate
        .encrypt();
      
      // Timeline
      const timelineInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address)
        .add8(6) // 6 months
        .encrypt();

      const tx = await contract.connect(signers.alice).submitIdea(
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
      expect(ideaCount).to.equal(1);

      const userSubmissions = await contract.getUserSubmissions(signers.alice.address);
      expect(userSubmissions.length).to.equal(1);
      expect(userSubmissions[0]).to.equal(0);
    });

    it("multiple users can submit ideas", async function () {
      // Alice submits
      const aliceInputs = await fhevm.createEncryptedInput(contractAddress, signers.alice.address);
      aliceInputs.add256(111n);
      const aliceTitle = await aliceInputs.encrypt();
      
      const aliceDesc = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(222n).encrypt();
      const aliceCat = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(1).encrypt();
      const aliceImpact = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add16(80).encrypt();
      const aliceRes = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add32(40000).encrypt();
      const aliceTime = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(3).encrypt();

      await contract.connect(signers.alice).submitIdea(
        aliceTitle.handles[0], aliceTitle.inputProof,
        aliceDesc.handles[0], aliceDesc.inputProof,
        aliceCat.handles[0], aliceCat.inputProof,
        aliceImpact.handles[0], aliceImpact.inputProof,
        aliceRes.handles[0], aliceRes.inputProof,
        aliceTime.handles[0], aliceTime.inputProof
      );

      // Bob submits
      const bobInputs = await fhevm.createEncryptedInput(contractAddress, signers.bob.address);
      bobInputs.add256(333n);
      const bobTitle = await bobInputs.encrypt();
      
      const bobDesc = await fhevm.createEncryptedInput(contractAddress, signers.bob.address).add256(444n).encrypt();
      const bobCat = await fhevm.createEncryptedInput(contractAddress, signers.bob.address).add8(3).encrypt();
      const bobImpact = await fhevm.createEncryptedInput(contractAddress, signers.bob.address).add16(90).encrypt();
      const bobRes = await fhevm.createEncryptedInput(contractAddress, signers.bob.address).add32(60000).encrypt();
      const bobTime = await fhevm.createEncryptedInput(contractAddress, signers.bob.address).add8(9).encrypt();

      await contract.connect(signers.bob).submitIdea(
        bobTitle.handles[0], bobTitle.inputProof,
        bobDesc.handles[0], bobDesc.inputProof,
        bobCat.handles[0], bobCat.inputProof,
        bobImpact.handles[0], bobImpact.inputProof,
        bobRes.handles[0], bobRes.inputProof,
        bobTime.handles[0], bobTime.inputProof
      );

      const ideaCount = await contract.getIdeaCount();
      expect(ideaCount).to.equal(2);

      const aliceSubmissions = await contract.getUserSubmissions(signers.alice.address);
      expect(aliceSubmissions.length).to.equal(1);

      const bobSubmissions = await contract.getUserSubmissions(signers.bob.address);
      expect(bobSubmissions.length).to.equal(1);
    });
  });

  describe("Evaluation", function () {
    let ideaId: number;

    beforeEach(async function () {
      // Grant evaluator roles
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator1.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator2.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator3.address);

      // Alice submits an idea
      const titleInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(12345n).encrypt();
      const descInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(67890n).encrypt();
      const categoryInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(2).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add16(85).encrypt();
      const resourcesInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add32(50000).encrypt();
      const timelineInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(6).encrypt();

      const tx = await contract.connect(signers.alice).submitIdea(
        titleInput.handles[0], titleInput.inputProof,
        descInput.handles[0], descInput.inputProof,
        categoryInput.handles[0], categoryInput.inputProof,
        impactInput.handles[0], impactInput.inputProof,
        resourcesInput.handles[0], resourcesInput.inputProof,
        timelineInput.handles[0], timelineInput.inputProof
      );
      await tx.wait();
      ideaId = 0;
    });

    it("evaluator can submit evaluation", async function () {
      // Evaluator1 submits scores
      const innovationInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const feasibilityInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(7).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const alignmentInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const scalabilityInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const feedbackInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add256(99999n).encrypt();

      const tx = await contract.connect(signers.evaluator1).submitEvaluation(
        ideaId,
        innovationInput.handles[0], innovationInput.inputProof,
        feasibilityInput.handles[0], feasibilityInput.inputProof,
        impactInput.handles[0], impactInput.inputProof,
        alignmentInput.handles[0], alignmentInput.inputProof,
        scalabilityInput.handles[0], scalabilityInput.inputProof,
        feedbackInput.handles[0], feedbackInput.inputProof
      );
      await tx.wait();

      const idea = await contract.ideas(ideaId);
      expect(idea.evaluationCount).to.equal(1);
    });

    it("non-evaluator cannot submit evaluation", async function () {
      const innovationInput = await fhevm.createEncryptedInput(contractAddress, signers.charlie.address).add8(9).encrypt();
      const feasibilityInput = await fhevm.createEncryptedInput(contractAddress, signers.charlie.address).add8(7).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.charlie.address).add8(8).encrypt();
      const alignmentInput = await fhevm.createEncryptedInput(contractAddress, signers.charlie.address).add8(9).encrypt();
      const scalabilityInput = await fhevm.createEncryptedInput(contractAddress, signers.charlie.address).add8(8).encrypt();
      const feedbackInput = await fhevm.createEncryptedInput(contractAddress, signers.charlie.address).add256(99999n).encrypt();

      await expect(
        contract.connect(signers.charlie).submitEvaluation(
          ideaId,
          innovationInput.handles[0], innovationInput.inputProof,
          feasibilityInput.handles[0], feasibilityInput.inputProof,
          impactInput.handles[0], impactInput.inputProof,
          alignmentInput.handles[0], alignmentInput.inputProof,
          scalabilityInput.handles[0], scalabilityInput.inputProof,
          feedbackInput.handles[0], feedbackInput.inputProof
        )
      ).to.be.reverted;
    });

    it("evaluator cannot evaluate twice", async function () {
      // First evaluation
      const innovationInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const feasibilityInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(7).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const alignmentInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const scalabilityInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const feedbackInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add256(99999n).encrypt();

      await contract.connect(signers.evaluator1).submitEvaluation(
        ideaId,
        innovationInput.handles[0], innovationInput.inputProof,
        feasibilityInput.handles[0], feasibilityInput.inputProof,
        impactInput.handles[0], impactInput.inputProof,
        alignmentInput.handles[0], alignmentInput.inputProof,
        scalabilityInput.handles[0], scalabilityInput.inputProof,
        feedbackInput.handles[0], feedbackInput.inputProof
      );

      // Second evaluation (should fail)
      const innovation2 = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(10).encrypt();
      const feasibility2 = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(10).encrypt();
      const impact2 = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(10).encrypt();
      const alignment2 = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(10).encrypt();
      const scalability2 = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(10).encrypt();
      const feedback2 = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add256(88888n).encrypt();

      await expect(
        contract.connect(signers.evaluator1).submitEvaluation(
          ideaId,
          innovation2.handles[0], innovation2.inputProof,
          feasibility2.handles[0], feasibility2.inputProof,
          impact2.handles[0], impact2.inputProof,
          alignment2.handles[0], alignment2.inputProof,
          scalability2.handles[0], scalability2.inputProof,
          feedback2.handles[0], feedback2.inputProof
        )
      ).to.be.revertedWith("Already evaluated");
    });
  });

  describe("Score Aggregation", function () {
    let ideaId: number;

    beforeEach(async function () {
      // Grant evaluator roles
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator1.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator2.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator3.address);

      // Alice submits an idea
      const titleInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(12345n).encrypt();
      const descInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(67890n).encrypt();
      const categoryInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(2).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add16(85).encrypt();
      const resourcesInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add32(50000).encrypt();
      const timelineInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(6).encrypt();

      await contract.connect(signers.alice).submitIdea(
        titleInput.handles[0], titleInput.inputProof,
        descInput.handles[0], descInput.inputProof,
        categoryInput.handles[0], categoryInput.inputProof,
        impactInput.handles[0], impactInput.inputProof,
        resourcesInput.handles[0], resourcesInput.inputProof,
        timelineInput.handles[0], timelineInput.inputProof
      );
      ideaId = 0;
    });

    it("cannot aggregate before minimum evaluations", async function () {
      // Only 1 evaluation
      const innovationInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const feasibilityInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(7).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const alignmentInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const scalabilityInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const feedbackInput = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add256(99999n).encrypt();

      await contract.connect(signers.evaluator1).submitEvaluation(
        ideaId,
        innovationInput.handles[0], innovationInput.inputProof,
        feasibilityInput.handles[0], feasibilityInput.inputProof,
        impactInput.handles[0], impactInput.inputProof,
        alignmentInput.handles[0], alignmentInput.inputProof,
        scalabilityInput.handles[0], scalabilityInput.inputProof,
        feedbackInput.handles[0], feedbackInput.inputProof
      );

      await expect(
        contract.aggregateScores(ideaId, [signers.evaluator1.address])
      ).to.be.revertedWith("Not enough evaluations");
    });

    it("can aggregate after minimum evaluations", async function () {
      // Evaluator 1
      const eval1_innovation = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const eval1_feasibility = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(7).encrypt();
      const eval1_impact = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const eval1_alignment = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(9).encrypt();
      const eval1_scalability = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add8(8).encrypt();
      const eval1_feedback = await fhevm.createEncryptedInput(contractAddress, signers.evaluator1.address).add256(99999n).encrypt();

      await contract.connect(signers.evaluator1).submitEvaluation(
        ideaId,
        eval1_innovation.handles[0], eval1_innovation.inputProof,
        eval1_feasibility.handles[0], eval1_feasibility.inputProof,
        eval1_impact.handles[0], eval1_impact.inputProof,
        eval1_alignment.handles[0], eval1_alignment.inputProof,
        eval1_scalability.handles[0], eval1_scalability.inputProof,
        eval1_feedback.handles[0], eval1_feedback.inputProof
      );

      // Evaluator 2
      const eval2_innovation = await fhevm.createEncryptedInput(contractAddress, signers.evaluator2.address).add8(8).encrypt();
      const eval2_feasibility = await fhevm.createEncryptedInput(contractAddress, signers.evaluator2.address).add8(8).encrypt();
      const eval2_impact = await fhevm.createEncryptedInput(contractAddress, signers.evaluator2.address).add8(9).encrypt();
      const eval2_alignment = await fhevm.createEncryptedInput(contractAddress, signers.evaluator2.address).add8(8).encrypt();
      const eval2_scalability = await fhevm.createEncryptedInput(contractAddress, signers.evaluator2.address).add8(9).encrypt();
      const eval2_feedback = await fhevm.createEncryptedInput(contractAddress, signers.evaluator2.address).add256(88888n).encrypt();

      await contract.connect(signers.evaluator2).submitEvaluation(
        ideaId,
        eval2_innovation.handles[0], eval2_innovation.inputProof,
        eval2_feasibility.handles[0], eval2_feasibility.inputProof,
        eval2_impact.handles[0], eval2_impact.inputProof,
        eval2_alignment.handles[0], eval2_alignment.inputProof,
        eval2_scalability.handles[0], eval2_scalability.inputProof,
        eval2_feedback.handles[0], eval2_feedback.inputProof
      );

      // Evaluator 3
      const eval3_innovation = await fhevm.createEncryptedInput(contractAddress, signers.evaluator3.address).add8(9).encrypt();
      const eval3_feasibility = await fhevm.createEncryptedInput(contractAddress, signers.evaluator3.address).add8(9).encrypt();
      const eval3_impact = await fhevm.createEncryptedInput(contractAddress, signers.evaluator3.address).add8(8).encrypt();
      const eval3_alignment = await fhevm.createEncryptedInput(contractAddress, signers.evaluator3.address).add8(8).encrypt();
      const eval3_scalability = await fhevm.createEncryptedInput(contractAddress, signers.evaluator3.address).add8(7).encrypt();
      const eval3_feedback = await fhevm.createEncryptedInput(contractAddress, signers.evaluator3.address).add256(77777n).encrypt();

      await contract.connect(signers.evaluator3).submitEvaluation(
        ideaId,
        eval3_innovation.handles[0], eval3_innovation.inputProof,
        eval3_feasibility.handles[0], eval3_feasibility.inputProof,
        eval3_impact.handles[0], eval3_impact.inputProof,
        eval3_alignment.handles[0], eval3_alignment.inputProof,
        eval3_scalability.handles[0], eval3_scalability.inputProof,
        eval3_feedback.handles[0], eval3_feedback.inputProof
      );

      // Aggregate
      const tx = await contract.aggregateScores(ideaId, [
        signers.evaluator1.address,
        signers.evaluator2.address,
        signers.evaluator3.address
      ]);
      await tx.wait();

      const aggregate = await contract.ideaScores(ideaId);
      expect(aggregate.finalized).to.be.true;
    });
  });

  describe("Identity Reveal", function () {
    it("creator can reveal identity after aggregation", async function () {
      // Setup: Grant evaluator roles, submit idea, evaluate, aggregate
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator1.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator2.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator3.address);

      // Alice submits
      const titleInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(12345n).encrypt();
      const descInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(67890n).encrypt();
      const categoryInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(2).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add16(85).encrypt();
      const resourcesInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add32(50000).encrypt();
      const timelineInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(6).encrypt();

      await contract.connect(signers.alice).submitIdea(
        titleInput.handles[0], titleInput.inputProof,
        descInput.handles[0], descInput.inputProof,
        categoryInput.handles[0], categoryInput.inputProof,
        impactInput.handles[0], impactInput.inputProof,
        resourcesInput.handles[0], resourcesInput.inputProof,
        timelineInput.handles[0], timelineInput.inputProof
      );

      const ideaId = 0;

      // Three evaluators evaluate
      for (const evaluator of [signers.evaluator1, signers.evaluator2, signers.evaluator3]) {
        const innovation = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const feasibility = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const impact = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const alignment = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const scalability = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const feedback = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add256(11111n).encrypt();

        await contract.connect(evaluator).submitEvaluation(
          ideaId,
          innovation.handles[0], innovation.inputProof,
          feasibility.handles[0], feasibility.inputProof,
          impact.handles[0], impact.inputProof,
          alignment.handles[0], alignment.inputProof,
          scalability.handles[0], scalability.inputProof,
          feedback.handles[0], feedback.inputProof
        );
      }

      // Aggregate
      await contract.aggregateScores(ideaId, [
        signers.evaluator1.address,
        signers.evaluator2.address,
        signers.evaluator3.address
      ]);

      // Alice reveals
      const tx = await contract.connect(signers.alice).revealIdentity(ideaId);
      await tx.wait();

      const idea = await contract.ideas(ideaId);
      expect(idea.revealed).to.be.true;
      expect(idea.revealedCreator).to.equal(signers.alice.address);
    });

    it("non-creator cannot reveal identity", async function () {
      // Setup similar to above (omitted for brevity)
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator1.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator2.address);
      await contract.connect(signers.deployer).grantEvaluatorRole(signers.evaluator3.address);

      const titleInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(12345n).encrypt();
      const descInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add256(67890n).encrypt();
      const categoryInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(2).encrypt();
      const impactInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add16(85).encrypt();
      const resourcesInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add32(50000).encrypt();
      const timelineInput = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add8(6).encrypt();

      await contract.connect(signers.alice).submitIdea(
        titleInput.handles[0], titleInput.inputProof,
        descInput.handles[0], descInput.inputProof,
        categoryInput.handles[0], categoryInput.inputProof,
        impactInput.handles[0], impactInput.inputProof,
        resourcesInput.handles[0], resourcesInput.inputProof,
        timelineInput.handles[0], timelineInput.inputProof
      );

      const ideaId = 0;

      for (const evaluator of [signers.evaluator1, signers.evaluator2, signers.evaluator3]) {
        const innovation = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const feasibility = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const impact = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const alignment = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const scalability = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add8(9).encrypt();
        const feedback = await fhevm.createEncryptedInput(contractAddress, evaluator.address).add256(11111n).encrypt();

        await contract.connect(evaluator).submitEvaluation(
          ideaId,
          innovation.handles[0], innovation.inputProof,
          feasibility.handles[0], feasibility.inputProof,
          impact.handles[0], impact.inputProof,
          alignment.handles[0], alignment.inputProof,
          scalability.handles[0], scalability.inputProof,
          feedback.handles[0], feedback.inputProof
        );
      }

      await contract.aggregateScores(ideaId, [
        signers.evaluator1.address,
        signers.evaluator2.address,
        signers.evaluator3.address
      ]);

      // Bob tries to reveal Alice's idea
      await expect(
        contract.connect(signers.bob).revealIdentity(ideaId)
      ).to.be.revertedWith("Not the creator");
    });
  });
});

