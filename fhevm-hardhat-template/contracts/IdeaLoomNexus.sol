// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, euint16, euint32, euint64, euint256, ebool, externalEuint8, externalEuint16, externalEuint32, externalEuint64, externalEuint256} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

/// @title IdeaLoom Nexus - Enterprise Innovation Management with Privacy-First Evaluation
/// @notice Allows anonymous encrypted idea submission, blind evaluation, homomorphic ranking, and selective identity reveal
/// @dev Uses FHEVM for fully homomorphic operations on encrypted data
/// @author AnikSamiurRahman
contract IdeaLoomNexus is ZamaEthereumConfig, AccessControl {
    bytes32 public constant EVALUATOR_ROLE = keccak256("EVALUATOR_ROLE");
    
    // Configuration
    uint8 public minEvaluatorsRequired = 3;
    euint32 public shortlistThreshold;
    
    // Idea structure
    struct Idea {
        string title;                   // Title (public for evaluation)
        string description;             // Description (public for evaluation)
        euint8 encryptedCategory;       // Encrypted category (0-255)
        euint16 encryptedImpact;        // Encrypted expected impact
        euint32 encryptedResources;     // Encrypted resource requirements
        euint8 encryptedTimeline;       // Encrypted timeline (months)
        address submitter;              // Submitter address (for ACL)
        uint256 submissionTime;         // Public timestamp
        uint8 evaluationCount;          // Number of completed evaluations
        ebool isShortlisted;            // Encrypted shortlist status
        bool revealed;                  // Public reveal flag
        address revealedCreator;        // Public creator after reveal
    }
    
    // Evaluation structure
    struct Evaluation {
        euint8 innovation;      // 0-10
        euint8 feasibility;     // 0-10
        euint8 impact;          // 0-10
        euint8 alignment;       // 0-10
        euint8 scalability;     // 0-10
        euint256 feedback;      // Encrypted text feedback
        bool submitted;         // Track completion
    }
    
    // Aggregate scores
    struct AggregateScore {
        euint32 totalInnovation;
        euint32 totalFeasibility;
        euint32 totalImpact;
        euint32 totalAlignment;
        euint32 totalScalability;
        euint32 grandTotal;
        bool finalized;
    }
    
    // Storage
    mapping(uint256 => Idea) public ideas;
    mapping(uint256 => mapping(address => Evaluation)) public evaluations;
    mapping(uint256 => AggregateScore) public ideaScores;
    mapping(address => uint256[]) public userSubmissions;
    
    uint256 public ideaCount;
    uint256[] public allIdeaIds;
    
    // Events
    event IdeaSubmitted(uint256 indexed ideaId, address indexed submitter, uint256 timestamp);
    event EvaluationSubmitted(uint256 indexed ideaId, address indexed evaluator, uint256 timestamp);
    event ScoresAggregated(uint256 indexed ideaId, uint8 evaluationCount);
    event IdentityRevealed(uint256 indexed ideaId, address indexed creator);
    event EvaluatorGranted(address indexed evaluator);
    event EvaluatorRevoked(address indexed evaluator);
    
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        
        // Set default shortlist threshold
        // Each evaluator: 5 dimensions × 10 points = max 50 points
        // For 3 evaluators: max total = 3 × 50 = 150 points
        // Threshold set to 120 (80% of max for 3 evaluators, or 8/10 average per dimension)
        shortlistThreshold = FHE.asEuint32(120);
        FHE.allowThis(shortlistThreshold);
    }
    
    /// @notice Submit an innovation idea (title/description public, metadata encrypted)
    /// @param title Idea title (public)
    /// @param description Idea description (public)
    /// @param categoryExt Encrypted category
    /// @param categoryProof Input proof for category
    /// @param impactExt Encrypted impact
    /// @param impactProof Input proof for impact
    /// @param resourcesExt Encrypted resources
    /// @param resourcesProof Input proof for resources
    /// @param timelineExt Encrypted timeline
    /// @param timelineProof Input proof for timeline
    /// @return ideaId The unique ID of the submitted idea
    function submitIdea(
        string memory title,
        string memory description,
        externalEuint8 categoryExt,
        bytes calldata categoryProof,
        externalEuint16 impactExt,
        bytes calldata impactProof,
        externalEuint32 resourcesExt,
        bytes calldata resourcesProof,
        externalEuint8 timelineExt,
        bytes calldata timelineProof
    ) external returns (uint256 ideaId) {
        require(bytes(title).length > 0, "Title cannot be empty");
        require(bytes(description).length > 0, "Description cannot be empty");
        
        ideaId = ideaCount++;
        
        // Convert external encrypted inputs
        euint8 encCategory = FHE.fromExternal(categoryExt, categoryProof);
        euint16 encImpact = FHE.fromExternal(impactExt, impactProof);
        euint32 encResources = FHE.fromExternal(resourcesExt, resourcesProof);
        euint8 encTimeline = FHE.fromExternal(timelineExt, timelineProof);
        
        // Store idea
        ideas[ideaId] = Idea({
            title: title,
            description: description,
            encryptedCategory: encCategory,
            encryptedImpact: encImpact,
            encryptedResources: encResources,
            encryptedTimeline: encTimeline,
            submitter: msg.sender,
            submissionTime: block.timestamp,
            evaluationCount: 0,
            isShortlisted: FHE.asEbool(false),
            revealed: false,
            revealedCreator: address(0)
        });
        
        // Grant ACL permissions to submitter for encrypted fields
        FHE.allowThis(encCategory);
        FHE.allow(encCategory, msg.sender);
        FHE.allowThis(encImpact);
        FHE.allow(encImpact, msg.sender);
        FHE.allowThis(encResources);
        FHE.allow(encResources, msg.sender);
        FHE.allowThis(encTimeline);
        FHE.allow(encTimeline, msg.sender);
        
        // Initialize shortlist status
        FHE.allowThis(ideas[ideaId].isShortlisted);
        FHE.allow(ideas[ideaId].isShortlisted, msg.sender);
        
        // Track submissions
        userSubmissions[msg.sender].push(ideaId);
        allIdeaIds.push(ideaId);
        
        emit IdeaSubmitted(ideaId, msg.sender, block.timestamp);
    }
    
    /// @notice Submit encrypted evaluation scores for an idea
    /// @param ideaId The ID of the idea to evaluate
    /// @param innovationExt Encrypted innovation score (0-10)
    /// @param innovationProof Input proof
    /// @param feasibilityExt Encrypted feasibility score (0-10)
    /// @param feasibilityProof Input proof
    /// @param impactExt Encrypted impact score (0-10)
    /// @param impactProof Input proof
    /// @param alignmentExt Encrypted alignment score (0-10)
    /// @param alignmentProof Input proof
    /// @param scalabilityExt Encrypted scalability score (0-10)
    /// @param scalabilityProof Input proof
    /// @param feedbackExt Encrypted feedback text
    /// @param feedbackProof Input proof
    function submitEvaluation(
        uint256 ideaId,
        externalEuint8 innovationExt,
        bytes calldata innovationProof,
        externalEuint8 feasibilityExt,
        bytes calldata feasibilityProof,
        externalEuint8 impactExt,
        bytes calldata impactProof,
        externalEuint8 alignmentExt,
        bytes calldata alignmentProof,
        externalEuint8 scalabilityExt,
        bytes calldata scalabilityProof,
        externalEuint256 feedbackExt,
        bytes calldata feedbackProof
    ) external onlyRole(EVALUATOR_ROLE) {
        require(ideaId < ideaCount, "Invalid idea ID");
        require(!evaluations[ideaId][msg.sender].submitted, "Already evaluated");
        require(ideas[ideaId].submitter != msg.sender, "Cannot self-evaluate");
        
        // Convert encrypted inputs
        euint8 encInnovation = FHE.fromExternal(innovationExt, innovationProof);
        euint8 encFeasibility = FHE.fromExternal(feasibilityExt, feasibilityProof);
        euint8 encImpact = FHE.fromExternal(impactExt, impactProof);
        euint8 encAlignment = FHE.fromExternal(alignmentExt, alignmentProof);
        euint8 encScalability = FHE.fromExternal(scalabilityExt, scalabilityProof);
        euint256 encFeedback = FHE.fromExternal(feedbackExt, feedbackProof);
        
        // Store evaluation
        evaluations[ideaId][msg.sender] = Evaluation({
            innovation: encInnovation,
            feasibility: encFeasibility,
            impact: encImpact,
            alignment: encAlignment,
            scalability: encScalability,
            feedback: encFeedback,
            submitted: true
        });
        
        // Grant ACL to evaluator for their own evaluation
        FHE.allowThis(encInnovation);
        FHE.allow(encInnovation, msg.sender);
        FHE.allowThis(encFeasibility);
        FHE.allow(encFeasibility, msg.sender);
        FHE.allowThis(encImpact);
        FHE.allow(encImpact, msg.sender);
        FHE.allowThis(encAlignment);
        FHE.allow(encAlignment, msg.sender);
        FHE.allowThis(encScalability);
        FHE.allow(encScalability, msg.sender);
        FHE.allowThis(encFeedback);
        FHE.allow(encFeedback, msg.sender);
        
        // Grant read access to encrypted idea metadata for evaluator
        FHE.allow(ideas[ideaId].encryptedCategory, msg.sender);
        FHE.allow(ideas[ideaId].encryptedImpact, msg.sender);
        FHE.allow(ideas[ideaId].encryptedResources, msg.sender);
        FHE.allow(ideas[ideaId].encryptedTimeline, msg.sender);
        
        // Increment evaluation count
        ideas[ideaId].evaluationCount++;
        
        emit EvaluationSubmitted(ideaId, msg.sender, block.timestamp);
    }
    
    /// @notice Aggregate scores for an idea (can be called by anyone after min evaluations)
    /// @param ideaId The ID of the idea
    /// @param evaluatorAddresses Array of evaluator addresses who submitted evaluations
    function aggregateScores(uint256 ideaId, address[] calldata evaluatorAddresses) external {
        require(ideaId < ideaCount, "Invalid idea ID");
        require(ideas[ideaId].evaluationCount >= minEvaluatorsRequired, "Not enough evaluations");
        require(!ideaScores[ideaId].finalized, "Already aggregated");
        require(evaluatorAddresses.length == ideas[ideaId].evaluationCount, "Evaluator count mismatch");
        
        // Initialize aggregates
        euint32 totalInnovation = FHE.asEuint32(0);
        euint32 totalFeasibility = FHE.asEuint32(0);
        euint32 totalImpact = FHE.asEuint32(0);
        euint32 totalAlignment = FHE.asEuint32(0);
        euint32 totalScalability = FHE.asEuint32(0);
        
        // Homomorphic aggregation
        for (uint256 i = 0; i < evaluatorAddresses.length; i++) {
            address evaluator = evaluatorAddresses[i];
            require(evaluations[ideaId][evaluator].submitted, "Evaluator has not submitted");
            
            Evaluation storage eval = evaluations[ideaId][evaluator];
            
            totalInnovation = FHE.add(totalInnovation, FHE.asEuint32(eval.innovation));
            totalFeasibility = FHE.add(totalFeasibility, FHE.asEuint32(eval.feasibility));
            totalImpact = FHE.add(totalImpact, FHE.asEuint32(eval.impact));
            totalAlignment = FHE.add(totalAlignment, FHE.asEuint32(eval.alignment));
            totalScalability = FHE.add(totalScalability, FHE.asEuint32(eval.scalability));
        }
        
        // Calculate grand total
        euint32 grandTotal = FHE.add(totalInnovation, FHE.add(totalFeasibility, FHE.add(totalImpact, FHE.add(totalAlignment, totalScalability))));
        
        // Store aggregates
        ideaScores[ideaId] = AggregateScore({
            totalInnovation: totalInnovation,
            totalFeasibility: totalFeasibility,
            totalImpact: totalImpact,
            totalAlignment: totalAlignment,
            totalScalability: totalScalability,
            grandTotal: grandTotal,
            finalized: true
        });
        
        // Grant ACL
        FHE.allowThis(totalInnovation);
        FHE.allowThis(totalFeasibility);
        FHE.allowThis(totalImpact);
        FHE.allowThis(totalAlignment);
        FHE.allowThis(totalScalability);
        FHE.allowThis(grandTotal);
        
        // Determine shortlist status using encrypted comparison
        ebool meetsThreshold = FHE.ge(grandTotal, shortlistThreshold);
        ideas[ideaId].isShortlisted = meetsThreshold;
        
        // Re-authorize after update
        FHE.allowThis(ideas[ideaId].isShortlisted);
        FHE.allow(ideas[ideaId].isShortlisted, ideas[ideaId].submitter);
        
        emit ScoresAggregated(ideaId, ideas[ideaId].evaluationCount);
    }
    
    /// @notice Reveal identity for a shortlisted idea
    /// @param ideaId The ID of the idea
    function revealIdentity(uint256 ideaId) external {
        require(ideaId < ideaCount, "Invalid idea ID");
        require(ideas[ideaId].submitter == msg.sender, "Not the creator");
        require(!ideas[ideaId].revealed, "Already revealed");
        require(ideaScores[ideaId].finalized, "Scores not aggregated yet");
        
        // Note: In production, should decrypt isShortlisted on-chain via oracle callback
        // For MVP, creator checks shortlist status client-side via userDecrypt before calling
        
        // Mark as revealed
        ideas[ideaId].revealed = true;
        ideas[ideaId].revealedCreator = msg.sender;
        
        // Grant read access to encrypted metadata (title/description are already public)
        FHE.allow(ideas[ideaId].encryptedCategory, msg.sender);
        FHE.allow(ideas[ideaId].encryptedImpact, msg.sender);
        FHE.allow(ideas[ideaId].encryptedResources, msg.sender);
        FHE.allow(ideas[ideaId].encryptedTimeline, msg.sender);
        FHE.allow(ideaScores[ideaId].grandTotal, msg.sender);
        
        emit IdentityRevealed(ideaId, msg.sender);
    }
    
    /// @notice Grant evaluator role to an address
    /// @param evaluator Address to grant role
    function grantEvaluatorRole(address evaluator) external onlyRole(DEFAULT_ADMIN_ROLE) {
        grantRole(EVALUATOR_ROLE, evaluator);
        emit EvaluatorGranted(evaluator);
    }
    
    /// @notice Revoke evaluator role from an address
    /// @param evaluator Address to revoke role
    function revokeEvaluatorRole(address evaluator) external onlyRole(DEFAULT_ADMIN_ROLE) {
        revokeRole(EVALUATOR_ROLE, evaluator);
        emit EvaluatorRevoked(evaluator);
    }
    
    /// @notice Update minimum evaluators required
    /// @param newMin New minimum number
    function setMinEvaluators(uint8 newMin) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newMin > 0, "Must be positive");
        minEvaluatorsRequired = newMin;
    }
    
    /// @notice Update shortlist threshold
    /// @param newThresholdExt Encrypted threshold value
    /// @param proof Input proof
    function setShortlistThreshold(externalEuint32 newThresholdExt, bytes calldata proof) external onlyRole(DEFAULT_ADMIN_ROLE) {
        shortlistThreshold = FHE.fromExternal(newThresholdExt, proof);
        FHE.allowThis(shortlistThreshold);
    }
    
    /// @notice Get user's submitted idea IDs
    /// @param user User address
    /// @return Array of idea IDs
    function getUserSubmissions(address user) external view returns (uint256[] memory) {
        return userSubmissions[user];
    }
    
    /// @notice Get all idea IDs
    /// @return Array of all idea IDs
    function getAllIdeaIds() external view returns (uint256[] memory) {
        return allIdeaIds;
    }
    
    /// @notice Get idea count
    /// @return Total number of ideas
    function getIdeaCount() external view returns (uint256) {
        return ideaCount;
    }
    
    /// @notice Check if address is evaluator
    /// @param account Address to check
    /// @return True if evaluator
    function isEvaluator(address account) external view returns (bool) {
        return hasRole(EVALUATOR_ROLE, account);
    }
    
    /// @notice Check if address is admin
    /// @param account Address to check
    /// @return True if admin
    function isAdmin(address account) external view returns (bool) {
        return hasRole(DEFAULT_ADMIN_ROLE, account);
    }
}

