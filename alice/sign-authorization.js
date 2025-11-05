import { ethers } from 'ethers';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

// USDC EIP-3009 Domain and Types
const USDC_DOMAIN = {
    name: 'USDC',
    version: '2',
    chainId: 11155111, // Sepolia testnet
    verifyingContract: process.env.USDC_ADDRESS
};

const TRANSFER_WITH_AUTHORIZATION_TYPEHASH = {
    TransferWithAuthorization: [
        { name: 'from', type: 'address' },
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' }
    ]
};

class AliceTransferSigner {
    constructor() {
        if (!process.env.ALICE_PRIVATE_KEY) {
            throw new Error('ALICE_PRIVATE_KEY not found in environment');
        }

        this.wallet = new ethers.Wallet(process.env.ALICE_PRIVATE_KEY);
        this.usdcAddress = process.env.USDC_ADDRESS;
        this.bobAddress = process.env.BOB_ADDRESS;

        console.log(`🔑 Alice's address: ${this.wallet.address}`);
        console.log(`📍 Bob's address: ${this.bobAddress}`);
        console.log(`💰 USDC contract: ${this.usdcAddress}`);
    }

    generateNonce() {
        return '0x' + crypto.randomBytes(32).toString('hex');
    }

    async createTransferAuthorization(amountUsdc, validityDurationSeconds = 3600) {
        const now = Math.floor(Date.now() / 1000);
        const validAfter = now - 60; // Start 60 seconds ago to account for block time differences
        const validBefore = now + validityDurationSeconds;
        const nonce = this.generateNonce();

        // Convert USDC amount to 6-decimal format
        const value = ethers.parseUnits(amountUsdc.toString(), 6);

        const authorization = {
            from: this.wallet.address,
            to: this.bobAddress,
            value: value.toString(),
            validAfter,
            validBefore,
            nonce
        };

        console.log('\n📋 Transfer Authorization:');
        console.log(`   From: ${authorization.from}`);
        console.log(`   To: ${authorization.to}`);
        console.log(`   Amount: ${amountUsdc} USDC`);
        console.log(`   Valid from: ${new Date(validAfter * 1000).toISOString()}`);
        console.log(`   Valid until: ${new Date(validBefore * 1000).toISOString()}`);
        console.log(`   Nonce: ${nonce}`);

        return authorization;
    }

    async signAuthorization(authorization) {
        console.log('\n✍️  Signing authorization...');

        const signature = await this.wallet.signTypedData(
            USDC_DOMAIN,
            TRANSFER_WITH_AUTHORIZATION_TYPEHASH,
            authorization
        );

        const { r, s, v } = ethers.Signature.from(signature);

        console.log('✅ Signature created!');
        console.log(`   r: ${r}`);
        console.log(`   s: ${s}`);
        console.log(`   v: ${v}`);

        return { r, s, v, signature };
    }

    async sendToRelay(authorization, signature, relayUrl = 'http://localhost:3000') {
        const payload = {
            authorization,
            signature: {
                r: signature.r,
                s: signature.s,
                v: signature.v
            }
        };

        console.log('\n🚀 Sending to relay server...');

        try {
            const response = await fetch(`${relayUrl}/transfer`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            const result = await response.json();

            if (response.ok) {
                console.log('✅ Transfer submitted successfully!');
                console.log(`   Transaction hash: ${result.txHash}`);
                console.log(`   Explorer: https://etherscan.io/tx/${result.txHash}`);
            } else {
                console.error('❌ Transfer failed:', result.error);
            }

            return result;
        } catch (error) {
            console.error('❌ Network error:', error.message);
            throw error;
        }
    }

    async createAndSendTransfer(amountUsdc, relayUrl) {
        try {
            // Step 1: Create authorization
            const authorization = await this.createTransferAuthorization(amountUsdc);

            // Step 2: Sign authorization
            const signature = await this.signAuthorization(authorization);

            // Step 3: Send to relay
            const result = await this.sendToRelay(authorization, signature, relayUrl);

            return result;

        } catch (error) {
            console.error('❌ Error in transfer process:', error.message);
            throw error;
        }
    }
}

// CLI Interface
async function main() {
    const args = process.argv.slice(2);

    if (args.length < 1) {
        console.log('Usage: npm run alice <amount_usdc> [relay_url]');
        console.log('Example: npm run alice 10.5');
        console.log('Example: npm run alice 10.5 http://localhost:3000');
        process.exit(1);
    }

    const amountUsdc = parseFloat(args[0]);
    const relayUrl = args[1] || 'http://localhost:3000';

    if (isNaN(amountUsdc) || amountUsdc <= 0) {
        console.error('❌ Invalid amount. Please provide a positive number.');
        process.exit(1);
    }

    console.log('💸 Alice creating USDC transfer authorization...\n');

    const alice = new AliceTransferSigner();
    await alice.createAndSendTransfer(amountUsdc, relayUrl);
}

// Export for testing
export { AliceTransferSigner, USDC_DOMAIN, TRANSFER_WITH_AUTHORIZATION_TYPEHASH };

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main().catch(console.error);
}