import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

// Extended USDC ABI to check EIP-3009 support
const USDC_ABI = [
    "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s) external",
    "function DOMAIN_SEPARATOR() external view returns (bytes32)",
    "function name() external view returns (string)",
    "function version() external view returns (string)",
    "function balanceOf(address account) external view returns (uint256)",
    "function decimals() external view returns (uint8)",
    "function symbol() external view returns (string)",
    "function authorizationState(address authorizer, bytes32 nonce) external view returns (bool)"
];

async function debugContract() {
    console.log('🔍 Debugging USDC Contract on Sepolia\n');

    try {
        const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
        const contract = new ethers.Contract(process.env.USDC_ADDRESS, USDC_ABI, provider);

        console.log(`📍 Contract Address: ${process.env.USDC_ADDRESS}`);
        console.log(`🌐 Network: ${(await provider.getNetwork()).name}`);
        console.log(`⛽ Chain ID: ${(await provider.getNetwork()).chainId}\n`);

        // Basic token info
        try {
            const name = await contract.name();
            const symbol = await contract.symbol();
            const decimals = await contract.decimals();
            console.log(`📄 Token Info:`);
            console.log(`   Name: ${name}`);
            console.log(`   Symbol: ${symbol}`);
            console.log(`   Decimals: ${decimals}\n`);
        } catch (error) {
            console.log('❌ Failed to get basic token info:', error.message);
        }

        // Check EIP-3009 support
        try {
            const domainSeparator = await contract.DOMAIN_SEPARATOR();
            console.log(`🔐 Domain Separator: ${domainSeparator}`);

            // Try to get version if available
            try {
                const version = await contract.version();
                console.log(`📝 Version: ${version}`);
            } catch {
                console.log('📝 Version: Not available (might be v1)');
            }

            console.log('✅ EIP-3009 transferWithAuthorization appears to be supported\n');
        } catch (error) {
            console.log('❌ EIP-3009 not supported or different implementation:', error.message);
            return;
        }

        // Check Alice's balance
        const aliceWallet = new ethers.Wallet(process.env.ALICE_PRIVATE_KEY);
        try {
            const balance = await contract.balanceOf(aliceWallet.address);
            console.log(`💰 Alice's USDC Balance: ${ethers.formatUnits(balance, 6)} USDC`);

            if (balance === 0n) {
                console.log('⚠️  Alice has no USDC! You need to get some Sepolia USDC first.');
            }
        } catch (error) {
            console.log('❌ Failed to check Alice balance:', error.message);
        }

        // Check Cindy's ETH balance
        const cindyWallet = new ethers.Wallet(process.env.CINDY_PRIVATE_KEY);
        try {
            const ethBalance = await provider.getBalance(cindyWallet.address);
            console.log(`⛽ Cindy's ETH Balance: ${ethers.formatEther(ethBalance)} ETH`);

            if (ethBalance < ethers.parseEther('0.01')) {
                console.log('⚠️  Cindy needs more ETH for gas fees.');
            }
        } catch (error) {
            console.log('❌ Failed to check Cindy balance:', error.message);
        }

        console.log('\n🔗 Useful links:');
        console.log(`   Contract: https://sepolia.etherscan.io/address/${process.env.USDC_ADDRESS}`);
        console.log(`   Alice: https://sepolia.etherscan.io/address/${aliceWallet.address}`);
        console.log(`   Cindy: https://sepolia.etherscan.io/address/${cindyWallet.address}`);
        console.log(`   Bob: https://sepolia.etherscan.io/address/${process.env.BOB_ADDRESS}`);

    } catch (error) {
        console.error('❌ Debug failed:', error.message);
    }
}

debugContract();