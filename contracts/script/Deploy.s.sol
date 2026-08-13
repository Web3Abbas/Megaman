// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script} from "forge-std/Script.sol";
import {console2} from "forge-std/console2.sol";
import {Chameleon} from "../src/Chameleon.sol";

/// @title Chameleon deploy script
/// @notice Deploys the Chameleon token with launch branding. All parameters can be
///         overridden via environment variables; sensible launch defaults are baked in.
///
///         Env overrides (all optional):
///           TOKEN_NAME      — initial token name       (default "Chameleon")
///           TOKEN_SYMBOL    — initial token symbol     (default "CHMLN")
///           TOKEN_IMAGE_URI — initial image URI        (default "ipfs://<FILL_INITIAL_IMAGE_CID>")
///           INITIAL_HOLDER  — receives the 1B supply   (default: the broadcasting sender)
///
///         Usage (testnet, keystore-based — never a raw private key):
///           forge script script/Deploy.s.sol:Deploy \
///             --rpc-url https://rpc.testnet.chain.robinhood.com \
///             --account deployer --sender <DEPLOYER_ADDR> --broadcast
contract Deploy is Script {
    function run() external returns (Chameleon token) {
        string memory name_ = vm.envOr("TOKEN_NAME", string("Chameleon"));
        string memory symbol_ = vm.envOr("TOKEN_SYMBOL", string("CHMLN"));
        string memory imageURI_ = vm.envOr("TOKEN_IMAGE_URI", string("ipfs://<FILL_INITIAL_IMAGE_CID>"));
        address initialHolder = vm.envOr("INITIAL_HOLDER", address(0));

        vm.startBroadcast();

        if (initialHolder == address(0)) {
            // Default: the broadcasting deployer receives the full supply.
            (, initialHolder,) = vm.readCallers();
        }

        token = new Chameleon(name_, symbol_, imageURI_, initialHolder);

        vm.stopBroadcast();

        console2.log("Chameleon deployed at:", address(token));
        console2.log("  name:          ", token.name());
        console2.log("  symbol:        ", token.symbol());
        console2.log("  imageURI:      ", token.imageURI());
        console2.log("  initial holder:", initialHolder);
        console2.log("  total supply:  ", token.totalSupply());
    }
}
