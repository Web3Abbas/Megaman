# Chameleon — contract build / test / deploy / verify
#
# Prereq (one-time): import your deployer key into an encrypted Foundry keystore.
# Never put a raw private key in an env file.
#
#   cast wallet import deployer --interactive   # stored encrypted in ~/.foundry/keystores
#
# Then set these before deploying:
#   export DEPLOYER_ADDR=0xYourDeployerAddress
#   export TOKEN_IMAGE_URI=ipfs://<FILL_INITIAL_IMAGE_CID>   # optional override
#
# After a deploy, export the address for the verify targets:
#   export CONTRACT_ADDR=0xDeployedAddress

RH_MAINNET_RPC ?= https://rpc.mainnet.chain.robinhood.com
RH_TESTNET_RPC ?= https://rpc.testnet.chain.robinhood.com
MAINNET_CHAIN_ID = 4663
TESTNET_CHAIN_ID = 46630
MAINNET_VERIFIER_URL = https://robinhoodchain.blockscout.com/api/
TESTNET_VERIFIER_URL = https://explorer.testnet.chain.robinhood.com/api/

TOKEN_NAME ?= Chameleon
TOKEN_SYMBOL ?= CHMLN
TOKEN_IMAGE_URI ?= ipfs://<FILL_INITIAL_IMAGE_CID>
INITIAL_HOLDER ?= $(DEPLOYER_ADDR)

.PHONY: build test coverage deploy-testnet verify-testnet deploy-mainnet verify-mainnet

build:
	forge build

test:
	forge test -vvv

coverage:
	forge coverage

deploy-testnet:
	forge script script/Deploy.s.sol:Deploy \
		--rpc-url $(RH_TESTNET_RPC) \
		--account deployer --sender $(DEPLOYER_ADDR) \
		--broadcast

verify-testnet:
	forge verify-contract $(CONTRACT_ADDR) src/Chameleon.sol:Chameleon \
		--chain-id $(TESTNET_CHAIN_ID) \
		--rpc-url $(RH_TESTNET_RPC) \
		--verifier blockscout \
		--verifier-url $(TESTNET_VERIFIER_URL) \
		--constructor-args $$(cast abi-encode "constructor(string,string,string,address)" \
			"$(TOKEN_NAME)" "$(TOKEN_SYMBOL)" "$(TOKEN_IMAGE_URI)" $(INITIAL_HOLDER))

deploy-mainnet:
	forge script script/Deploy.s.sol:Deploy \
		--rpc-url $(RH_MAINNET_RPC) \
		--account deployer --sender $(DEPLOYER_ADDR) \
		--broadcast

verify-mainnet:
	forge verify-contract $(CONTRACT_ADDR) src/Chameleon.sol:Chameleon \
		--chain-id $(MAINNET_CHAIN_ID) \
		--rpc-url $(RH_MAINNET_RPC) \
		--verifier blockscout \
		--verifier-url $(MAINNET_VERIFIER_URL) \
		--constructor-args $$(cast abi-encode "constructor(string,string,string,address)" \
			"$(TOKEN_NAME)" "$(TOKEN_SYMBOL)" "$(TOKEN_IMAGE_URI)" $(INITIAL_HOLDER))
