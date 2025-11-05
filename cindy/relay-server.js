import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { ethers } from 'ethers';

dotenv.config();

// USDC Contract ABI (only the functions we need)
const USDC_ABI = [
    "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s) external",
    "function balanceOf(address account) external view returns (uint256)",
    "function decimals() external view returns (uint8)",
    "function name() external view returns (string)",
    "function symbol() external view returns (string)"
];

class CindyRelayServer {
    constructor() {
        if (!process.env.CINDY_PRIVATE_KEY) {
            throw new Error('CINDY_PRIVATE_KEY not found in environment');
        }

        if (!process.env.RPC_URL) {
            throw new Error('RPC_URL not found in environment');
        }

        // Initialize provider and wallet
        this.provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
        this.wallet = new ethers.Wallet(process.env.CINDY_PRIVATE_KEY, this.provider);

        // Initialize USDC contract
        this.usdcContract = new ethers.Contract(
            process.env.USDC_ADDRESS,
            USDC_ABI,
            this.wallet
        );

        this.port = process.env.PORT || 3000;

        console.log(`🔑 Cindy's address: ${this.wallet.address}`);
        console.log(`💰 USDC contract: ${process.env.USDC_ADDRESS}`);
        console.log(`🌐 RPC URL: ${process.env.RPC_URL}`);

        this.setupExpress();
    }

    setupExpress() {
        this.app = express();

        // Middleware
        this.app.use(cors());
        this.app.use(express.json({ limit: '10mb' }));

        // Routes
        this.app.post('/transfer', this.handleTransferAuthorization.bind(this));
        this.app.get('/status', this.handleStatus.bind(this));
        this.app.get('/balance/:address', this.handleBalance.bind(this));

        // Error handling
        this.app.use(this.errorHandler.bind(this));
    }

    async handleStatus(req, res) {
        try {
            const balance = await this.provider.getBalance(this.wallet.address);
            const usdcBalance = await this.usdcContract.balanceOf(this.wallet.address);

            res.json({
                status: 'online',
                relayer: this.wallet.address,
                ethBalance: ethers.formatEther(balance),
                usdcBalance: ethers.formatUnits(usdcBalance, 6),
                network: await this.provider.getNetwork()
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    async handleBalance(req, res) {
        try {
            const { address } = req.params;

            if (!ethers.isAddress(address)) {
                return res.status(400).json({ error: 'Invalid address' });
            }

            const usdcBalance = await this.usdcContract.balanceOf(address);

            res.json({
                address,
                usdcBalance: ethers.formatUnits(usdcBalance, 6)
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    async handleTransferAuthorization(req, res) {
        try {
            console.log('\n📨 Received transfer authorization request');

            const { authorization, signature } = req.body;

            // Validate request
            const validation = this.validateTransferRequest(authorization, signature);
            if (!validation.valid) {
                console.log('❌ Validation failed:', validation.error);
                return res.status(400).json({ error: validation.error });
            }

            console.log('✅ Request validation passed');
            console.log(`   From: ${authorization.from}`);
            console.log(`   To: ${authorization.to}`);
            console.log(`   Amount: ${ethers.formatUnits(authorization.value, 6)} USDC`);

            // Check Cindy's ETH balance for gas
            const ethBalance = await this.provider.getBalance(this.wallet.address);
            const gasRequired = ethers.parseEther('0.01'); // Estimate 0.01 ETH for gas

            if (ethBalance < gasRequired) {
                const error = `Insufficient ETH for gas. Need: ${ethers.formatEther(gasRequired)}, Have: ${ethers.formatEther(ethBalance)}`;
                console.log('❌ Gas check failed:', error);
                return res.status(500).json({ error });
            }

            console.log(`💨 Gas check passed. ETH balance: ${ethers.formatEther(ethBalance)}`);

            // Execute the transfer
            console.log('🚀 Broadcasting transaction...');
            const txHash = await this.executeTransfer(authorization, signature);

            console.log('✅ Transaction broadcasted successfully!');
            console.log(`   TX Hash: ${txHash}`);

            res.json({
                success: true,
                txHash,
                explorer: `https://etherscan.io/tx/${txHash}`,
                message: 'Transfer authorization executed successfully'
            });

        } catch (error) {
            console.error('❌ Error executing transfer:', error);
            res.status(500).json({
                error: error.message,
                code: error.code || 'UNKNOWN_ERROR'
            });
        }
    }

    validateTransferRequest(authorization, signature) {
        // Check required fields
        const requiredFields = ['from', 'to', 'value', 'validAfter', 'validBefore', 'nonce'];
        const requiredSigFields = ['r', 's', 'v'];

        for (const field of requiredFields) {
            if (!authorization[field]) {
                return { valid: false, error: `Missing authorization.${field}` };
            }
        }

        for (const field of requiredSigFields) {
            if (!signature[field]) {
                return { valid: false, error: `Missing signature.${field}` };
            }
        }

        // Validate addresses
        if (!ethers.isAddress(authorization.from)) {
            return { valid: false, error: 'Invalid from address' };
        }

        if (!ethers.isAddress(authorization.to)) {
            return { valid: false, error: 'Invalid to address' };
        }

        // Check time validity
        const now = Math.floor(Date.now() / 1000);
        if (now < authorization.validAfter) {
            return { valid: false, error: 'Authorization not yet valid' };
        }

        if (now > authorization.validBefore) {
            return { valid: false, error: 'Authorization expired' };
        }

        // Check value is positive
        if (BigInt(authorization.value) <= 0) {
            return { valid: false, error: 'Transfer value must be positive' };
        }

        return { valid: true };
    }

    async executeTransfer(authorization, signature) {
        try {
            // Estimate gas first
            const gasEstimate = await this.usdcContract.transferWithAuthorization.estimateGas(
                authorization.from,
                authorization.to,
                authorization.value,
                authorization.validAfter,
                authorization.validBefore,
                authorization.nonce,
                signature.v,
                signature.r,
                signature.s
            );

            console.log(`⛽ Estimated gas: ${gasEstimate.toString()}`);

            // Execute the transaction
            const tx = await this.usdcContract.transferWithAuthorization(
                authorization.from,
                authorization.to,
                authorization.value,
                authorization.validAfter,
                authorization.validBefore,
                authorization.nonce,
                signature.v,
                signature.r,
                signature.s,
                {
                    gasLimit: gasEstimate * 120n / 100n, // Add 20% buffer
                    type: 2 // EIP-1559 transaction
                }
            );

            console.log(`📤 Transaction sent: ${tx.hash}`);
            console.log('⏳ Waiting for confirmation...');

            // Wait for confirmation
            const receipt = await tx.wait(1);

            if (receipt.status === 1) {
                console.log('✅ Transaction confirmed!');
                console.log(`   Block: ${receipt.blockNumber}`);
                console.log(`   Gas used: ${receipt.gasUsed.toString()}`);
            } else {
                throw new Error('Transaction failed');
            }

            return tx.hash;

        } catch (error) {
            console.error('❌ Transaction execution failed:', error);

            // Parse common errors
            if (error.message.includes('FiatTokenV2: authorization is not yet valid')) {
                throw new Error('Authorization not yet valid');
            } else if (error.message.includes('FiatTokenV2: authorization is expired')) {
                throw new Error('Authorization expired');
            } else if (error.message.includes('FiatTokenV2: authorization is already used')) {
                throw new Error('Authorization already used (nonce replay)');
            } else if (error.message.includes('FiatTokenV2: invalid signature')) {
                throw new Error('Invalid signature');
            }

            throw error;
        }
    }

    errorHandler(error, req, res, next) {
        console.error('❌ Unhandled error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }

    async start() {
        try {
            // Test connection
            console.log('🔍 Testing provider connection...');
            const network = await this.provider.getNetwork();
            console.log(`✅ Connected to ${network.name} (Chain ID: ${network.chainId})`);

            // Check Cindy's balance
            const ethBalance = await this.provider.getBalance(this.wallet.address);
            console.log(`💰 Cindy's ETH balance: ${ethers.formatEther(ethBalance)}`);

            if (ethBalance < ethers.parseEther('0.01')) {
                console.warn('⚠️  Warning: Low ETH balance for gas fees');
            }

            // Start server
            this.app.listen(this.port, () => {
                console.log(`\n🚀 Cindy's Relay Server running on port ${this.port}`);
                console.log(`📡 Endpoints:`);
                console.log(`   POST /transfer      - Submit transfer authorization`);
                console.log(`   GET  /status        - Check relay server status`);
                console.log(`   GET  /balance/:addr - Check USDC balance`);
                console.log(`\n✅ Ready to relay USDC transfers!\n`);
            });

        } catch (error) {
            console.error('❌ Failed to start relay server:', error);
            process.exit(1);
        }
    }
}

// Start server if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const cindy = new CindyRelayServer();
    cindy.start();
}

export { CindyRelayServer };