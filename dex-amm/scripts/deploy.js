const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Starting DEX AMM deployment...");

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);

  // ---------------- Deploy Mock Tokens ----------------
  const MockERC20 = await ethers.getContractFactory("MockERC20");

  const tokenA = await MockERC20.deploy("Token A", "TKA");
  await tokenA.deployed();
  console.log("Token A deployed at:", tokenA.address);

  const tokenB = await MockERC20.deploy("Token B", "TKB");
  await tokenB.deployed();
  console.log("Token B deployed at:", tokenB.address);

  // ---------------- Deploy DEX ----------------
  const DEX = await ethers.getContractFactory("DEX");

  const dex = await DEX.deploy(tokenA.address, tokenB.address);
  await dex.deployed();
  console.log("DEX deployed at:", dex.address);

  // ---------------- Initial Setup (Optional) ----------------
  // Approve DEX to spend deployer's tokens
  const approveAmount = ethers.utils.parseEther("100000");

  await tokenA.approve(dex.address, approveAmount);
  await tokenB.approve(dex.address, approveAmount);
  console.log("DEX approved to spend deployer's tokens");

  console.log("✅ Deployment completed successfully");
}

// Run the script
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
