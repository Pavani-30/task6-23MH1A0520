# task6-23MH1A0520

# DEX AMM Project

## Overview
This project implements a simplified Decentralized Exchange (DEX) using an Automated Market Maker (AMM) model inspired by Uniswap V2. The DEX allows users to provide liquidity, perform token swaps, and earn trading fees without relying on centralized intermediaries or order books.

The system demonstrates how modern DeFi protocols achieve decentralized price discovery using smart contracts and mathematical formulas.

---

## Features
- Initial and subsequent liquidity provision
- Liquidity removal with proportional share calculation
- Token swaps using constant product formula (x * y = k)
- 0.3% trading fee for liquidity providers
- LP token minting and burning
- Fully tested using Hardhat and Chai
- Dockerized environment for consistent evaluation

---

## Architecture
The project consists of the following components:

- **DEX.sol**  
  Core AMM contract responsible for managing liquidity pools, swaps, LP accounting, and fee logic.

- **MockERC20.sol**  
  ERC-20 test tokens used to simulate real assets during testing and development.

- **Test Suite (DEX.test.js)**  
  Comprehensive Hardhat test suite covering liquidity management, swaps, pricing, fees, events, and edge cases.

- **Docker Configuration**  
  Ensures a reproducible environment for compiling and testing the project.

The architecture is intentionally simple to focus on AMM mechanics rather than frontend or governance complexity.

---

## Mathematical Implementation

### Constant Product Formula
The AMM follows the invariant:
x * y = k


Where:
- `x` is the reserve of Token A
- `y` is the reserve of Token B
- `k` remains approximately constant

During a swap, one reserve increases while the other decreases in a way that preserves the invariant, enabling automatic price discovery.

---

### Fee Calculation
A 0.3% trading fee is applied to every swap.

Implementation:
- Only 99.7% of the input amount is used in swap calculations
- The remaining 0.3% stays in the pool
- This increases total pool value, benefiting liquidity providers

Formula:
amountInWithFee = amountIn * 997 / 1000


---

### LP Token Minting

**Initial Liquidity**
LP = sqrt(amountA * amountB)

**Subsequent Liquidity**
LP = min(
amountA * totalLiquidity / reserveA,
amountB * totalLiquidity / reserveB
)

LP tokens represent proportional ownership of the pool and are burned when liquidity is removed.

---

## Setup Instructions

### Prerequisites
- Docker and Docker Compose installed
- Git installed
### Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd dex-amm

2. Start Docker environment:
docker-compose up -d

3. Compile contracts:
docker-compose exec app npm run compile

4. Run tests:
docker-compose exec app npm test

5. Check coverage:
docker-compose exec app npm run coverage

6. Stop Docker:
docker-compose down

### Running Tests Locally (without Docker)
npm install
npm run compile
npm test

### Contract Addresses

This project is intended for local development and evaluation.
No public testnet deployments are included.

### Known Limitations

No frontend UI (contract-only implementation)
No oracle-based pricing
No slippage protection parameters
No governance or upgrade mechanism
Simplified LP accounting (single pool only)

### Security Considerations

Solidity ^0.8.x provides built-in overflow/underflow protection
Input validation ensures non-zero liquidity and swap amounts
Liquidity ownership is tracked per provider
AMM math prevents pool draining
Reentrancy is mitigated by state updates before external calls