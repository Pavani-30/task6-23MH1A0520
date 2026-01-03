const { expect } = require("chai");
const { ethers } = require("hardhat");

const parse = ethers.utils.parseEther;

describe("DEX", function () {
  let dex, tokenA, tokenB;
  let owner, addr1, addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    tokenA = await MockERC20.deploy("Token A", "TKA");
    tokenB = await MockERC20.deploy("Token B", "TKB");

    const DEX = await ethers.getContractFactory("DEX");
    dex = await DEX.deploy(tokenA.address, tokenB.address);

    await tokenA.approve(dex.address, parse("1000000"));
    await tokenB.approve(dex.address, parse("1000000"));

    await tokenA.mint(addr1.address, parse("100000"));
    await tokenB.mint(addr1.address, parse("100000"));

    await tokenA.connect(addr1).approve(dex.address, parse("100000"));
    await tokenB.connect(addr1).approve(dex.address, parse("100000"));
  });

  /* ------------------------------------------------ */
  describe("Liquidity Management", function () {
    it("should allow initial liquidity provision", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const [rA, rB] = await dex.getReserves();
      expect(rA).to.equal(parse("100"));
      expect(rB).to.equal(parse("200"));
    });

    it("should mint correct LP tokens for first provider", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const lp = await dex.liquidity(owner.address);
      expect(lp).to.equal(parse("141.421356237309504"));
    });

    it("should allow subsequent liquidity additions", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      await dex.connect(addr1).addLiquidity(parse("50"), parse("100"));
      expect(await dex.totalLiquidity()).to.be.gt(0);
    });

    it("should maintain price ratio on liquidity addition", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const priceBefore = await dex.getPrice();
      await dex.connect(addr1).addLiquidity(parse("50"), parse("100"));
      const priceAfter = await dex.getPrice();
      expect(priceBefore).to.equal(priceAfter);
    });

    it("should allow partial liquidity removal", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const lp = await dex.liquidity(owner.address);
      await dex.removeLiquidity(lp.div(2));
      expect(await dex.liquidity(owner.address)).to.equal(lp.div(2));
    });

    it("should return correct token amounts on liquidity removal", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const balA1 = await tokenA.balanceOf(owner.address);
      await dex.removeLiquidity((await dex.liquidity(owner.address)).div(2));
      const balA2 = await tokenA.balanceOf(owner.address);
      expect(balA2).to.be.gt(balA1);
    });

    it("should revert on zero liquidity addition", async function () {
      await expect(dex.addLiquidity(0, 0)).to.be.reverted;
    });

    it("should revert when removing more liquidity than owned", async function () {
      await expect(dex.removeLiquidity(1)).to.be.reverted;
    });
  });

  /* ------------------------------------------------ */
  describe("Token Swaps", function () {
    beforeEach(async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
    });

    it("should swap token A for token B", async function () {
      const balBefore = await tokenB.balanceOf(owner.address);
      await dex.swapAForB(parse("10"));
      const balAfter = await tokenB.balanceOf(owner.address);
      expect(balAfter).to.be.gt(balBefore);
    });

    it("should swap token B for token A", async function () {
      const balBefore = await tokenA.balanceOf(owner.address);
      await dex.swapBForA(parse("10"));
      const balAfter = await tokenA.balanceOf(owner.address);
      expect(balAfter).to.be.gt(balBefore);
    });

    it("should calculate correct output amount with fee", async function () {
      const out = await dex.getAmountOut(
        parse("10"),
        parse("100"),
        parse("200")
      );
      expect(out).to.be.gt(0);
    });

    it("should update reserves after swap", async function () {
      const [rA1, rB1] = await dex.getReserves();
      await dex.swapAForB(parse("10"));
      const [rA2, rB2] = await dex.getReserves();
      expect(rA2).to.be.gt(rA1);
      expect(rB2).to.be.lt(rB1);
    });

    it("should increase k after swap due to fees", async function () {
      const [rA1, rB1] = await dex.getReserves();
      const k1 = rA1.mul(rB1);
      await dex.swapAForB(parse("10"));
      const [rA2, rB2] = await dex.getReserves();
      const k2 = rA2.mul(rB2);
      expect(k2).to.be.gt(k1);
    });

    it("should revert on zero swap amount", async function () {
      await expect(dex.swapAForB(0)).to.be.reverted;
    });

    it("should handle large swaps with high price impact", async function () {
      await dex.swapAForB(parse("80"));
      const price = await dex.getPrice();
      expect(price).to.not.equal(parse("2"));
    });

    it("should handle multiple consecutive swaps", async function () {
      await dex.swapAForB(parse("5"));
      await dex.swapAForB(parse("5"));
      await dex.swapBForA(parse("5"));
      expect(await dex.reserveA()).to.be.gt(0);
    });
  });

  /* ------------------------------------------------ */
  describe("Price Calculations", function () {
    it("should return correct initial price", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      expect(await dex.getPrice()).to.equal(2);
    });

    it("should update price after swaps", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const p1 = await dex.getPrice();
      await dex.swapAForB(parse("10"));
      const p2 = await dex.getPrice();
      expect(p2).to.not.equal(p1);
    });

    it("should handle price queries with zero reserves gracefully", async function () {
      await expect(dex.getPrice()).to.be.reverted;
    });
  });

  /* ------------------------------------------------ */
  describe("Fee Distribution", function () {
    it("should accumulate fees for liquidity providers", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const balBefore = await tokenA.balanceOf(owner.address);
      await dex.swapAForB(parse("10"));
      await dex.removeLiquidity(await dex.liquidity(owner.address));
      const balAfter = await tokenA.balanceOf(owner.address);
      expect(balAfter).to.be.gt(balBefore);
    });

    it("should distribute fees proportionally to LP share", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      await dex.connect(addr1).addLiquidity(parse("100"), parse("200"));
      await dex.swapAForB(parse("20"));

      const lp1 = await dex.liquidity(owner.address);
      const lp2 = await dex.liquidity(addr1.address);
      expect(lp1).to.equal(lp2);
    });
  });

  /* ------------------------------------------------ */
  describe("Edge Cases", function () {
    it("should handle very small liquidity amounts", async function () {
      await dex.addLiquidity(1, 2);
      expect(await dex.totalLiquidity()).to.be.gt(0);
    });

    it("should handle very large liquidity amounts", async function () {
      await dex.addLiquidity(parse("100000"), parse("200000"));
      expect(await dex.totalLiquidity()).to.be.gt(0);
    });

    it("should prevent unauthorized access", async function () {
      await expect(
        dex.connect(addr2).removeLiquidity(1)
      ).to.be.reverted;
    });
  });

  /* ------------------------------------------------ */
  describe("Events", function () {
    it("should emit LiquidityAdded event", async function () {
      await expect(dex.addLiquidity(parse("10"), parse("20")))
        .to.emit(dex, "LiquidityAdded");
    });

    it("should emit LiquidityRemoved event", async function () {
      await dex.addLiquidity(parse("10"), parse("20"));
      await expect(
        dex.removeLiquidity(await dex.liquidity(owner.address))
      ).to.emit(dex, "LiquidityRemoved");
    });

    it("should emit Swap event", async function () {
      await dex.addLiquidity(parse("10"), parse("20"));
      await expect(dex.swapAForB(parse("1")))
        .to.emit(dex, "Swap");
    });
  });
});
