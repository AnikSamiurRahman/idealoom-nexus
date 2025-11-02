/**
 * Check if Hardhat node is running on localhost:8545
 * Used by dev:mock script to ensure local environment is ready
 */

async function checkIfHardhatNodeIsRunning() {
  try {
    const response = await fetch("http://localhost:8545", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_blockNumber",
        params: [],
        id: 1,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const blockNumber = parseInt(data.result, 16);
      console.log(`✅ Hardhat node is running. Current block: ${blockNumber}`);
      return;
    }
  } catch (error) {
    // Connection failed
  }

  console.error("\n");
  console.error("===============================================================================\n");
  console.error(" 💥❌ Local Hardhat Node is not running!\n");
  console.error("   To start Hardhat Node:");
  console.error("   ----------------------");
  console.error("   ✅ 1. Open a new terminal window");
  console.error("   ✅ 2. Navigate to: ../fhevm-hardhat-template");
  console.error("   ✅ 3. Run: npx hardhat node");
  console.error("\n===============================================================================\n");
  console.error("\n");
  process.exit(1);
}

checkIfHardhatNodeIsRunning();

