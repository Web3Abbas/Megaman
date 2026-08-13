// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Chameleon} from "../src/Chameleon.sol";

contract ChameleonTest is Test {
    Chameleon internal token;

    address internal holder = makeAddr("holder");
    address internal otherHolder = makeAddr("otherHolder");
    address internal stranger = makeAddr("stranger");

    string internal constant INITIAL_NAME = "Chameleon";
    string internal constant INITIAL_SYMBOL = "CHMLN";
    string internal constant INITIAL_IMAGE = "ipfs://bafyInitialImageCid";
    uint256 internal constant TOTAL_SUPPLY = 1_000_000_000 * 1e18;

    event SkinChanged(
        address indexed changer,
        string name,
        string symbol,
        string imageURI,
        uint256 burned,
        uint256 timestamp
    );

    event ContractURIUpdated();

    function setUp() public {
        token = new Chameleon(INITIAL_NAME, INITIAL_SYMBOL, INITIAL_IMAGE, holder);
        // Deployment starts the global cooldown; move past it so individual tests
        // exercise their own cooldown scenarios explicitly.
        vm.warp(block.timestamp + token.COOLDOWN());
    }

    /*//////////////////////////////////////////////////////////////
                             INITIAL STATE
    //////////////////////////////////////////////////////////////*/

    function test_InitialState() public view {
        assertEq(token.name(), INITIAL_NAME);
        assertEq(token.symbol(), INITIAL_SYMBOL);
        assertEq(token.imageURI(), INITIAL_IMAGE);
        assertEq(token.decimals(), 18);
        assertEq(token.totalSupply(), TOTAL_SUPPLY);
        assertEq(token.balanceOf(holder), TOTAL_SUPPLY);
        assertEq(token.balanceOf(stranger), 0);
        assertEq(token.COOLDOWN(), 120);
        assertEq(token.BURN_DIVISOR(), 1000);
    }

    /*//////////////////////////////////////////////////////////////
                            CHANGE SKIN — HAPPY
    //////////////////////////////////////////////////////////////*/

    function test_ChangeSkin_BurnsExactlyOnePerMille() public {
        // Give a fresh wallet exactly 1,000,000 tokens so the math is legible.
        uint256 bal = 1_000_000e18;
        vm.prank(holder);
        token.transfer(otherHolder, bal);

        uint256 supplyBefore = token.totalSupply();
        uint256 expectedBurn = 1_000e18; // 1,000,000e18 / 1000

        vm.prank(otherHolder);
        token.changeSkin("Iguana", "IGUA", "ipfs://bafyNewImageCid");

        assertEq(token.balanceOf(otherHolder), bal - expectedBurn);
        assertEq(token.totalSupply(), supplyBefore - expectedBurn);
        assertEq(token.name(), "Iguana");
        assertEq(token.symbol(), "IGUA");
        assertEq(token.imageURI(), "ipfs://bafyNewImageCid");
        assertEq(token.lastChangeAt(), block.timestamp);
    }

    /*//////////////////////////////////////////////////////////////
                             COOLDOWN RULES
    //////////////////////////////////////////////////////////////*/

    function test_ChangeSkin_RevertsDuringCooldown() public {
        vm.prank(holder);
        token.changeSkin("First", "ONE", "ipfs://bafyFirst");

        // Immediately again: blocked.
        vm.prank(holder);
        vm.expectRevert(bytes("cooldown"));
        token.changeSkin("Second", "TWO", "ipfs://bafySecond");

        // One second before the cooldown ends: still blocked.
        vm.warp(block.timestamp + token.COOLDOWN() - 1);
        vm.prank(holder);
        vm.expectRevert(bytes("cooldown"));
        token.changeSkin("Second", "TWO", "ipfs://bafySecond");

        // Exactly at cooldown end: allowed.
        vm.warp(block.timestamp + 1);
        vm.prank(holder);
        token.changeSkin("Second", "TWO", "ipfs://bafySecond");
        assertEq(token.name(), "Second");
    }

    function test_GlobalCooldown_BlocksDifferentUser() public {
        // Two DIFFERENT holders: the cooldown must be global, not per-user.
        vm.prank(holder);
        token.transfer(otherHolder, 10_000e18);

        vm.prank(holder);
        token.changeSkin("First", "ONE", "ipfs://bafyFirst");

        // A different, fully-funded holder is still blocked inside the window.
        vm.warp(block.timestamp + 60);
        vm.prank(otherHolder);
        vm.expectRevert(bytes("cooldown"));
        token.changeSkin("Second", "TWO", "ipfs://bafySecond");

        // After the global window elapses, the other holder can change.
        vm.warp(block.timestamp + 60);
        vm.prank(otherHolder);
        token.changeSkin("Second", "TWO", "ipfs://bafySecond");
        assertEq(token.name(), "Second");
    }

    /*//////////////////////////////////////////////////////////////
                            BALANCE RULES
    //////////////////////////////////////////////////////////////*/

    function test_ChangeSkin_RevertsZeroBalance() public {
        vm.prank(stranger);
        vm.expectRevert(bytes("no balance"));
        token.changeSkin("Nope", "NOPE", "ipfs://bafyNope");
    }

    function test_ChangeSkin_RevertsDustBalance() public {
        // 999 base units: 999 / 1000 == 0, so the burn rounds to zero and must revert.
        vm.prank(holder);
        token.transfer(otherHolder, 999);

        vm.prank(otherHolder);
        vm.expectRevert(bytes("balance too low"));
        token.changeSkin("Dust", "DUST", "ipfs://bafyDust");

        // 1000 base units is the exact minimum that works (burns 1 base unit).
        vm.prank(holder);
        token.transfer(otherHolder, 1);
        vm.prank(otherHolder);
        token.changeSkin("Dust", "DUST", "ipfs://bafyDust");
        assertEq(token.balanceOf(otherHolder), 999);
    }

    /*//////////////////////////////////////////////////////////////
                          STRING LENGTH RULES
    //////////////////////////////////////////////////////////////*/

    function test_ChangeSkin_RevertsBadStringLengths() public {
        string memory okName = "Fine Name";
        string memory okSymbol = "FINE";
        string memory okImage = "ipfs://bafyFine";

        // Empty name / over-max name (33 bytes).
        vm.prank(holder);
        vm.expectRevert(bytes("name must be 1-32 bytes"));
        token.changeSkin("", okSymbol, okImage);

        vm.prank(holder);
        vm.expectRevert(bytes("name must be 1-32 bytes"));
        token.changeSkin("123456789012345678901234567890123", okSymbol, okImage);

        // Empty symbol / over-max symbol (11 bytes).
        vm.prank(holder);
        vm.expectRevert(bytes("symbol must be 1-10 bytes"));
        token.changeSkin(okName, "", okImage);

        vm.prank(holder);
        vm.expectRevert(bytes("symbol must be 1-10 bytes"));
        token.changeSkin(okName, "12345678901", okImage);

        // Empty image URI / over-max image URI (201 bytes).
        vm.prank(holder);
        vm.expectRevert(bytes("imageURI must be 1-200 bytes"));
        token.changeSkin(okName, okSymbol, "");

        bytes memory longUri = new bytes(201);
        for (uint256 i = 0; i < 201; i++) {
            longUri[i] = "a";
        }
        vm.prank(holder);
        vm.expectRevert(bytes("imageURI must be 1-200 bytes"));
        token.changeSkin(okName, okSymbol, string(longUri));

        // Boundary values (32 / 10 / 200 bytes) are accepted.
        bytes memory maxUri = new bytes(200);
        for (uint256 i = 0; i < 200; i++) {
            maxUri[i] = "b";
        }
        vm.prank(holder);
        token.changeSkin("12345678901234567890123456789012", "1234567890", string(maxUri));
        assertEq(bytes(token.name()).length, 32);
        assertEq(bytes(token.symbol()).length, 10);
        assertEq(bytes(token.imageURI()).length, 200);
    }

    /*//////////////////////////////////////////////////////////////
                                EVENTS
    //////////////////////////////////////////////////////////////*/

    function test_EmitsSkinChangedAndContractURIUpdated() public {
        uint256 expectedBurn = token.balanceOf(holder) / token.BURN_DIVISOR();

        vm.expectEmit(true, true, true, true, address(token));
        emit SkinChanged(holder, "Gecko", "GCKO", "ipfs://bafyGecko", expectedBurn, block.timestamp);
        vm.expectEmit(true, true, true, true, address(token));
        emit ContractURIUpdated();

        vm.prank(holder);
        token.changeSkin("Gecko", "GCKO", "ipfs://bafyGecko");
    }

    function test_ConstructorEmitsInitialSkin() public {
        vm.expectEmit(true, true, true, true);
        emit SkinChanged(address(this), INITIAL_NAME, INITIAL_SYMBOL, INITIAL_IMAGE, 0, block.timestamp);
        vm.expectEmit(true, true, true, true);
        emit ContractURIUpdated();
        new Chameleon(INITIAL_NAME, INITIAL_SYMBOL, INITIAL_IMAGE, holder);
    }

    /*//////////////////////////////////////////////////////////////
                             CONTRACT URI
    //////////////////////////////////////////////////////////////*/

    function test_ContractURIReflectsCurrentState() public {
        assertEq(
            token.contractURI(),
            'data:application/json;utf8,{"name":"Chameleon","symbol":"CHMLN","image":"ipfs://bafyInitialImageCid"}'
        );

        vm.prank(holder);
        token.changeSkin("Anole", "ANOL", "ipfs://bafyAnole");

        assertEq(
            token.contractURI(),
            'data:application/json;utf8,{"name":"Anole","symbol":"ANOL","image":"ipfs://bafyAnole"}'
        );
    }

    /*//////////////////////////////////////////////////////////////
                             VIEW HELPERS
    //////////////////////////////////////////////////////////////*/

    function test_TimeUntilNextChange() public {
        // Past the deploy cooldown (from setUp): ready now.
        assertEq(token.timeUntilNextChange(), 0);

        vm.prank(holder);
        token.changeSkin("Skink", "SKNK", "ipfs://bafySkink");

        assertEq(token.timeUntilNextChange(), 120);

        vm.warp(block.timestamp + 45);
        assertEq(token.timeUntilNextChange(), 75);

        vm.warp(block.timestamp + 75);
        assertEq(token.timeUntilNextChange(), 0);
    }

    /*//////////////////////////////////////////////////////////////
                               FUZZING
    //////////////////////////////////////////////////////////////*/

    function testFuzz_BurnMath(uint256 bal) public {
        bal = bound(bal, 1000, 1e30);

        // TOTAL_SUPPLY is 1e27, below the 1e30 upper bound, so mint a dedicated
        // token instance whose fuzzed holder balance can reach the full range.
        Chameleon fuzzToken = new Chameleon(INITIAL_NAME, INITIAL_SYMBOL, INITIAL_IMAGE, address(this));
        deal(address(fuzzToken), otherHolder, bal, true);
        vm.warp(block.timestamp + fuzzToken.COOLDOWN());

        uint256 supplyBefore = fuzzToken.totalSupply();
        uint256 expectedBurn = bal / 1000;

        vm.prank(otherHolder);
        fuzzToken.changeSkin("Fuzzed", "FUZZ", "ipfs://bafyFuzz");

        assertEq(fuzzToken.balanceOf(otherHolder), bal - expectedBurn, "post-balance mismatch");
        assertEq(fuzzToken.totalSupply(), supplyBefore - expectedBurn, "supply mismatch");
    }

    function testFuzz_CooldownAlwaysEnforced(uint256 dt) public {
        vm.prank(holder);
        token.changeSkin("Base", "BASE", "ipfs://bafyBase");
        uint256 changedAt = token.lastChangeAt();

        // Any warp strictly inside the window must revert.
        uint256 early = bound(dt, 0, token.COOLDOWN() - 1);
        vm.warp(changedAt + early);
        vm.prank(holder);
        vm.expectRevert(bytes("cooldown"));
        token.changeSkin("Early", "EARL", "ipfs://bafyEarly");

        // Any warp at or past the window must succeed.
        uint256 late = bound(dt, token.COOLDOWN(), token.COOLDOWN() + 365 days);
        vm.warp(changedAt + late);
        vm.prank(holder);
        token.changeSkin("Late", "LATE", "ipfs://bafyLate");
        assertEq(token.name(), "Late");
    }
}
