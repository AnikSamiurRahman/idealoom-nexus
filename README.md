# IdeaLoom Nexus

A decentralized innovation platform built on FHEVM (Fully Homomorphic Encryption Virtual Machine) that enables private and secure evaluation of innovation proposals.

## Overview

IdeaLoom Nexus is a blockchain-based dApp that allows users to submit innovation ideas with encrypted sensitive data. Evaluators can assess proposals while maintaining privacy through fully homomorphic encryption, ensuring that sensitive information remains confidential during the evaluation process.

## Features

- **Encrypted Submission**: Submit innovation ideas with encrypted numeric data (category, impact, resources, timeline)
- **Private Evaluation**: Evaluators can assess proposals without seeing sensitive encrypted values
- **Secure Aggregation**: Scores are aggregated using homomorphic encryption operations
- **Shortlisting**: Automatic shortlisting based on encrypted score thresholds
- **Identity Protection**: Optional identity revelation for shortlisted ideas
- **Admin Panel**: Role-based access control for evaluator management

## Architecture

### Smart Contracts (`fhevm-hardhat-template/`)

- **IdeaLoomNexus.sol**: Main contract handling idea submission, evaluation, and aggregation
- Uses FHEVM v0.9 for encrypted data operations
- Implements OpenZeppelin AccessControl for role management
- Deployed on Sepolia testnet

### Frontend (`idealoom-nexus-frontend/`)

- **Next.js 15**: React framework with static export
- **FHEVM Integration**: Supports both production Relayer SDK and local mock mode
- **Wallet Integration**: MetaMask and EIP-6963 wallet support
- **TypeScript**: Full type safety

## Tech Stack

- **Blockchain**: Ethereum (Sepolia testnet)
- **Encryption**: FHEVM v0.9.1
- **Frontend**: Next.js 15, React, TypeScript
- **Web3**: ethers.js v6
- **Styling**: Tailwind CSS
- **Deployment**: Vercel (static export)

## Project Structure

```
.
├── fhevm-hardhat-template/    # Smart contracts and deployment
│   ├── contracts/             # Solidity contracts
│   ├── deploy/                # Deployment scripts
│   ├── test/                  # Contract tests
│   └── tasks/                 # Hardhat tasks
│
└── idealoom-nexus-frontend/   # Next.js frontend application
    ├── app/                   # Next.js app router pages
    ├── components/            # React components
    ├── hooks/                 # Custom React hooks
    ├── fhevm/                 # FHEVM integration layer
    └── abi/                   # Contract ABIs (generated)
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Hardhat (for contract development)
- MetaMask or compatible Web3 wallet
- Sepolia testnet ETH (for transactions)

### Smart Contract Setup

```bash
cd fhevm-hardhat-template
npm install
npx hardhat compile
npx hardhat test
```

### Frontend Setup

```bash
cd idealoom-nexus-frontend
npm install
npm run genabi  # Generate contract ABIs
npm run dev:mock  # Local development with mock FHEVM
# or
npm run dev  # Production mode with Relayer SDK
```

### Deployment

#### Smart Contract (Sepolia)

```bash
cd fhevm-hardhat-template
npx hardhat run deploy/deployIdeaLoom.ts --network sepolia
```

#### Frontend (Vercel)

```bash
cd idealoom-nexus-frontend
npm run build
npx vercel --prod
```

## Usage

1. **Submit an Idea**: Navigate to `/submit` and fill in the innovation proposal form
2. **Evaluate Ideas**: Evaluators can access `/evaluate` to assess submitted proposals
3. **View Submissions**: Check your submissions at `/my-submissions`
4. **Showcase**: View shortlisted ideas at `/showcase`
5. **Admin**: Manage evaluator roles at `/admin`

## FHEVM Application Points

- **Encrypted Input**: Category, expected impact, resource requirements, and timeline are encrypted before submission
- **Homomorphic Operations**: Score aggregation uses FHE.add operations on encrypted values
- **User Decryption**: Submitters can decrypt their own aggregated scores and shortlist status using EIP-712 signatures
- **ACL Authorization**: FHEVM Access Control List ensures only authorized users can decrypt specific handles

## Security Considerations

- Sensitive numeric data is encrypted using FHEVM
- Title and description are stored as plaintext for evaluator readability
- Evaluator addresses are not revealed until identity revelation
- Role-based access control prevents unauthorized actions

## License

See LICENSE files in respective directories.

## Contributing

This is a demonstration project. For production use, please review security best practices and conduct thorough audits.


