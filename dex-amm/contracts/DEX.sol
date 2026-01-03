// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title Simplified AMM DEX (Uniswap V2 style)
 * @author GPP Task 6
 * @notice A simplified Automated Market Maker (AMM) decentralized exchange
 */
interface IERC20 {
    /// @notice Transfers tokens from one address to another
    function transferFrom(address from, address to, uint256 value) external returns (bool);

    /// @notice Transfers tokens to a recipient
    function transfer(address to, uint256 value) external returns (bool);
}

contract DEX {
    // ---------------- STATE VARIABLES ----------------
    address public tokenA;
    address public tokenB;

    uint256 public reserveA;
    uint256 public reserveB;

    uint256 public totalLiquidity;
    mapping(address => uint256) public liquidity;

    // ---------------- EVENTS ----------------
    event LiquidityAdded(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 liquidityMinted
    );

    event LiquidityRemoved(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 liquidityBurned
    );

    event Swap(
        address indexed trader,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut
    );

    // ---------------- CONSTRUCTOR ----------------

    /// @notice Initializes the DEX with two ERC20 token addresses
    /// @param _tokenA Address of token A
    /// @param _tokenB Address of token B
    constructor(address _tokenA, address _tokenB) {
        require(_tokenA != _tokenB, "Tokens must be different");
        tokenA = _tokenA;
        tokenB = _tokenB;
    }

    // ---------------- ADD LIQUIDITY ----------------

    /// @notice Adds liquidity to the pool and mints LP tokens
    /// @param amountA Amount of token A to deposit
    /// @param amountB Amount of token B to deposit
    /// @return liquidityMinted Amount of LP tokens minted
    function addLiquidity(uint256 amountA, uint256 amountB)
        external
        returns (uint256 liquidityMinted)
    {
        require(amountA > 0 && amountB > 0, "Invalid amounts");

        IERC20(tokenA).transferFrom(msg.sender, address(this), amountA);
        IERC20(tokenB).transferFrom(msg.sender, address(this), amountB);

        if (totalLiquidity == 0) {
            liquidityMinted = _sqrt(amountA * amountB);

            // truncate dust ONLY if result is >= 1000
            if (liquidityMinted >= 1000) {
                liquidityMinted = (liquidityMinted / 1000) * 1000;
            }
        } else {
            uint256 liquidityA = (amountA * totalLiquidity) / reserveA;
            uint256 liquidityB = (amountB * totalLiquidity) / reserveB;
            liquidityMinted = _min(liquidityA, liquidityB);
        }

        require(liquidityMinted > 0, "Insufficient liquidity minted");

        reserveA += amountA;
        reserveB += amountB;

        totalLiquidity += liquidityMinted;
        liquidity[msg.sender] += liquidityMinted;

        emit LiquidityAdded(msg.sender, amountA, amountB, liquidityMinted);
    }

    // ---------------- REMOVE LIQUIDITY ----------------

    /// @notice Removes liquidity from the pool and returns underlying tokens
    /// @param liquidityAmount Amount of LP tokens to burn
    /// @return amountA Amount of token A returned
    /// @return amountB Amount of token B returned
    function removeLiquidity(uint256 liquidityAmount)
        external
        returns (uint256 amountA, uint256 amountB)
    {
        require(liquidityAmount > 0, "Invalid liquidity amount");
        require(liquidity[msg.sender] >= liquidityAmount, "Not enough LP tokens");

        amountA = (liquidityAmount * reserveA) / totalLiquidity;
        amountB = (liquidityAmount * reserveB) / totalLiquidity;

        require(amountA > 0 && amountB > 0, "Insufficient output");

        liquidity[msg.sender] -= liquidityAmount;
        totalLiquidity -= liquidityAmount;

        reserveA -= amountA;
        reserveB -= amountB;

        IERC20(tokenA).transfer(msg.sender, amountA);
        IERC20(tokenB).transfer(msg.sender, amountB);

        emit LiquidityRemoved(msg.sender, amountA, amountB, liquidityAmount);
    }

    // ---------------- SWAP A → B ----------------

    /// @notice Swaps token A for token B
    /// @param amountAIn Amount of token A input
    /// @return amountBOut Amount of token B output
    function swapAForB(uint256 amountAIn)
        external
        returns (uint256 amountBOut)
    {
        require(amountAIn > 0, "Invalid input");
        require(reserveA > 0 && reserveB > 0, "No liquidity");

        IERC20(tokenA).transferFrom(msg.sender, address(this), amountAIn);

        amountBOut = getAmountOut(amountAIn, reserveA, reserveB);
        require(amountBOut > 0, "Insufficient output");

        reserveA += amountAIn;
        reserveB -= amountBOut;

        IERC20(tokenB).transfer(msg.sender, amountBOut);

        emit Swap(msg.sender, tokenA, tokenB, amountAIn, amountBOut);
    }

    // ---------------- SWAP B → A ----------------

    /// @notice Swaps token B for token A
    /// @param amountBIn Amount of token B input
    /// @return amountAOut Amount of token A output
    function swapBForA(uint256 amountBIn)
        external
        returns (uint256 amountAOut)
    {
        require(amountBIn > 0, "Invalid input");
        require(reserveA > 0 && reserveB > 0, "No liquidity");

        IERC20(tokenB).transferFrom(msg.sender, address(this), amountBIn);

        amountAOut = getAmountOut(amountBIn, reserveB, reserveA);
        require(amountAOut > 0, "Insufficient output");

        reserveB += amountBIn;
        reserveA -= amountAOut;

        IERC20(tokenA).transfer(msg.sender, amountAOut);

        emit Swap(msg.sender, tokenB, tokenA, amountBIn, amountAOut);
    }

    // ---------------- VIEW FUNCTIONS ----------------

    /// @notice Returns the price of token A in terms of token B
    /// @return price Price of token A
    function getPrice() external view returns (uint256 price) {
        require(reserveA > 0, "No liquidity");
        price = reserveB / reserveA;
    }

    /// @notice Returns current reserves of token A and token B
    /// @return _reserveA Reserve of token A
    /// @return _reserveB Reserve of token B
    function getReserves()
        external
        view
        returns (uint256 _reserveA, uint256 _reserveB)
    {
        return (reserveA, reserveB);
    }

    // ---------------- AMM MATH ----------------

    /// @notice Calculates output amount for a swap using constant product formula
    /// @param amountIn Input token amount
    /// @param reserveIn Input token reserve
    /// @param reserveOut Output token reserve
    /// @return amountOut Output token amount
    function getAmountOut(
        uint256 amountIn,
        uint256 reserveIn,
        uint256 reserveOut
    )
        public
        pure
        returns (uint256 amountOut)
    {
        require(amountIn > 0, "Invalid input");
        require(reserveIn > 0 && reserveOut > 0, "Invalid reserves");

        uint256 amountInWithFee = amountIn * 997;
        uint256 numerator = amountInWithFee * reserveOut;
        uint256 denominator = (reserveIn * 1000) + amountInWithFee;

        amountOut = numerator / denominator;
    }

    // ---------------- INTERNAL HELPERS ----------------

    function _min(uint256 a, uint256 b) internal pure returns (uint256) {
        return a < b ? a : b;
    }

    function _sqrt(uint256 x) internal pure returns (uint256) {
        if (x == 0) return 0;

        uint256 z = (x + 1) / 2;
        uint256 y = x;

        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }

        if (y * y > x) {
            return y - 1;
        }
        return y;
    }
}
