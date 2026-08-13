// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";

/// @title Chameleon — the memecoin that changes its skin
/// @notice A fixed-supply, ownerless ERC-20 on Robinhood Chain where any holder can burn
///         0.1% of their own balance to change the token's on-chain name, symbol, and
///         image URI. A single GLOBAL 120-second cooldown applies between changes.
/// @dev    No owner, no admin functions, no upgradeability, no pausing. Supply is minted
///         once in the constructor and can only ever decrease (via skin-change burns or
///         ERC20Burnable's burn/burnFrom).
///
///         OpenZeppelin v5 keeps ERC20's name/symbol in private storage, so this contract
///         holds its own mutable copies (`_tokenName` / `_tokenSymbol`) and overrides the
///         `name()` / `symbol()` getters — the correct mutable-metadata pattern for OZ v5.
///
///         Arbitrum Nitro note: the cooldown uses block.timestamp (sequencer time), never
///         block.number, because block.number on Orbit chains returns an L1 block estimate.
contract Chameleon is ERC20, ERC20Burnable {
    /// @dev Mutable token name returned by {name}. (OZ v5's own `_name` is private,
    ///      hence the distinct identifier.)
    string private _tokenName;

    /// @dev Mutable token symbol returned by {symbol}.
    string private _tokenSymbol;

    /// @notice Current token image, an `ipfs://<CID>` URI (also surfaced via {contractURI}).
    string public imageURI;

    /// @notice Timestamp of the most recent skin change (set to deploy time at construction).
    uint256 public lastChangeAt;

    /// @notice Global cooldown between skin changes, in seconds. Applies to everyone.
    uint256 public constant COOLDOWN = 120;

    /// @notice Burn divisor: a change costs balance / 1000, i.e. 0.1% of the caller's balance.
    uint256 public constant BURN_DIVISOR = 1000;

    /// @notice Fixed total supply minted at deploy: 1 billion tokens, 18 decimals.
    uint256 public constant INITIAL_SUPPLY = 1_000_000_000 * 1e18;

    /// @notice Emitted on every skin change (and once at deploy for the initial skin).
    /// @param changer   The holder who paid the burn (the deployer for the constructor emit).
    /// @param name      The new token name.
    /// @param symbol    The new token symbol.
    /// @param imageURI  The new image URI (`ipfs://<CID>`).
    /// @param burned    Amount of tokens burned to pay for the change (0 at deploy).
    /// @param timestamp Block timestamp of the change.
    event SkinChanged(
        address indexed changer,
        string name,
        string symbol,
        string imageURI,
        uint256 burned,
        uint256 timestamp
    );

    /// @notice ERC-7572 signal: emitted whenever {contractURI} content changes so that
    ///         indexers and marketplaces refetch the contract-level metadata.
    event ContractURIUpdated();

    /// @notice Deploys the token, mints the full fixed supply, and sets the initial skin.
    /// @dev    Starts the global cooldown immediately (lastChangeAt = deploy timestamp),
    ///         so the first skin change is possible COOLDOWN seconds after deploy.
    /// @param name_         Initial token name (e.g. "Chameleon").
    /// @param symbol_       Initial token symbol (e.g. "CHMLN").
    /// @param imageURI_     Initial image URI (`ipfs://<CID>`).
    /// @param initialHolder Address receiving the entire 1B supply.
    constructor(
        string memory name_,
        string memory symbol_,
        string memory imageURI_,
        address initialHolder
    ) ERC20(name_, symbol_) {
        _tokenName = name_;
        _tokenSymbol = symbol_;
        imageURI = imageURI_;
        lastChangeAt = block.timestamp;

        _mint(initialHolder, INITIAL_SUPPLY);

        emit SkinChanged(msg.sender, name_, symbol_, imageURI_, 0, block.timestamp);
        emit ContractURIUpdated();
    }

    /// @notice Returns the current (mutable) token name.
    function name() public view override returns (string memory) {
        return _tokenName;
    }

    /// @notice Returns the current (mutable) token symbol.
    function symbol() public view override returns (string memory) {
        return _tokenSymbol;
    }

    /// @notice ERC-7572 contract-level metadata as an on-chain data URI.
    /// @dev    Built with string.concat; reflects the live name/symbol/image at call time.
    /// @return A `data:application/json;utf8,...` string with name, symbol, and image.
    function contractURI() external view returns (string memory) {
        return string.concat(
            'data:application/json;utf8,{"name":"',
            _tokenName,
            '","symbol":"',
            _tokenSymbol,
            '","image":"',
            imageURI,
            '"}'
        );
    }

    /// @notice Burn 0.1% of your balance to change the token's name, symbol, and image.
    /// @dev    Reverts if the global cooldown has not elapsed, if the caller holds no
    ///         tokens, if the caller's balance is dust (burn amount rounds to zero), or
    ///         if any of the new strings is empty or over its maximum byte length.
    /// @param newName     New token name, 1..32 bytes.
    /// @param newSymbol   New token symbol, 1..10 bytes.
    /// @param newImageURI New image URI, 1..200 bytes (`ipfs://<CID>` recommended).
    function changeSkin(
        string calldata newName,
        string calldata newSymbol,
        string calldata newImageURI
    ) external {
        require(block.timestamp >= lastChangeAt + COOLDOWN, "cooldown");

        uint256 bal = balanceOf(msg.sender);
        require(bal > 0, "no balance");

        uint256 burnAmount = bal / BURN_DIVISOR;
        require(burnAmount > 0, "balance too low");

        require(bytes(newName).length >= 1 && bytes(newName).length <= 32, "name must be 1-32 bytes");
        require(bytes(newSymbol).length >= 1 && bytes(newSymbol).length <= 10, "symbol must be 1-10 bytes");
        require(bytes(newImageURI).length >= 1 && bytes(newImageURI).length <= 200, "imageURI must be 1-200 bytes");

        _burn(msg.sender, burnAmount);

        _tokenName = newName;
        _tokenSymbol = newSymbol;
        imageURI = newImageURI;
        lastChangeAt = block.timestamp;

        emit SkinChanged(msg.sender, newName, newSymbol, newImageURI, burnAmount, block.timestamp);
        emit ContractURIUpdated();
    }

    /// @notice Seconds until the next skin change is allowed; 0 if a change is possible now.
    /// @return Remaining cooldown in seconds.
    function timeUntilNextChange() external view returns (uint256) {
        uint256 readyAt = lastChangeAt + COOLDOWN;
        if (block.timestamp >= readyAt) return 0;
        return readyAt - block.timestamp;
    }
}
