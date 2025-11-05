import { AliceTransferSigner } from '../alice/sign-authorization.js';
import { CindyRelayServer } from '../cindy/relay-server.js';
import dotenv from 'dotenv';

dotenv.config();

// Example test demonstrating the full flow
async function runExample() {
    console.log('🧪 Running EIP-3009 Transfer Example\n');
    console.log('📋 This example demonstrates:');
    console.log('   1. Alice signs a USDC transfer authorization (no gas needed)');
    console.log('   2. Alice sends the signed authorization to Cindy\'s API');
    console.log('   3. Cindy broadcasts the transaction and pays gas fees\n');

    try {
        // Initialize Alice
        console.log('👩 Initializing Alice...');
        const alice = new AliceTransferSigner();

        // Create transfer authorization for 10 USDC
        const amountUsdc = 10;
        console.log(`\n💸 Alice wants to send ${amountUsdc} USDC to Bob`);

        const authorization = await alice.createTransferAuthorization(amountUsdc);
        const signature = await alice.signAuthorization(authorization);

        console.log('\n📋 Complete Authorization Package:');
        console.log('Authorization:', JSON.stringify(authorization, null, 2));
        console.log('Signature:', JSON.stringify({
            r: signature.r,
            s: signature.s,
            v: signature.v
        }, null, 2));

        console.log('\n✅ Example completed successfully!');
        console.log('\n📝 To run the full flow:');
        console.log('   1. Update .env with your private keys and RPC URL');
        console.log('   2. Start Cindy\'s server: npm run cindy');
        console.log('   3. In another terminal, run Alice: npm run alice 10');

    } catch (error) {
        console.error('❌ Example failed:', error.message);
    }
}

// Test signature verification
async function testSignatureVerification() {
    console.log('\n🔐 Testing EIP-712 Signature Verification\n');

    try {
        const alice = new AliceTransferSigner();

        // Create a test authorization
        const authorization = await alice.createTransferAuthorization(1);
        const signature = await alice.signAuthorization(authorization);

        // Import ethers for verification
        const { ethers } = await import('ethers');

        // Reconstruct the domain and types for verification
        const domain = {
            name: 'USDC',
            version: '2',
            chainId: 11155111,
            verifyingContract: process.env.USDC_ADDRESS
        };

        const types = {
            TransferWithAuthorization: [
                { name: 'from', type: 'address' },
                { name: 'to', type: 'address' },
                { name: 'value', type: 'uint256' },
                { name: 'validAfter', type: 'uint256' },
                { name: 'validBefore', type: 'uint256' },
                { name: 'nonce', type: 'bytes32' }
            ]
        };

        // Verify signature
        const recoveredAddress = ethers.verifyTypedData(domain, types, authorization, signature.signature);

        console.log(`🔑 Alice's address: ${alice.wallet.address}`);
        console.log(`🔍 Recovered address: ${recoveredAddress}`);
        console.log(`✅ Signature valid: ${recoveredAddress.toLowerCase() === alice.wallet.address.toLowerCase()}`);

    } catch (error) {
        console.error('❌ Signature verification failed:', error.message);
    }
}

// Generate mock data for testing
function generateMockData() {
    console.log('\n🎭 Mock Data for Testing\n');

    const { ethers } = require('ethers');

    // Generate Alice's wallet
    const aliceWallet = ethers.Wallet.createRandom();
    console.log('Alice (Sender - no ETH needed):');
    console.log(`  Private Key: ${aliceWallet.privateKey}`);
    console.log(`  Address: ${aliceWallet.address}\n`);

    // Generate Cindy's wallet
    const cindyWallet = ethers.Wallet.createRandom();
    console.log('Cindy (Relayer - needs ETH for gas):');
    console.log(`  Private Key: ${cindyWallet.privateKey}`);
    console.log(`  Address: ${cindyWallet.address}\n`);

    // Generate Bob's wallet
    const bobWallet = ethers.Wallet.createRandom();
    console.log('Bob (Recipient):');
    console.log(`  Address: ${bobWallet.address}\n`);

    console.log('💡 Copy these values to your .env file to test with fresh wallets');
}

// Main function
async function main() {
    const command = process.argv[2] || 'example';

    switch (command) {
        case 'example':
            await runExample();
            break;
        case 'verify':
            await testSignatureVerification();
            break;
        case 'mock':
            generateMockData();
            break;
        default:
            console.log('Usage:');
            console.log('  npm test          - Run basic example');
            console.log('  npm test verify   - Test signature verification');
            console.log('  npm test mock     - Generate mock wallet data');
    }
}

main().catch(console.error);