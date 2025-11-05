import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

async function getDomainFromContract() {
    const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);

    // ABI for domain related functions
    const abi = [
        "function name() external view returns (string)",
        "function version() external view returns (string)",
        "function DOMAIN_SEPARATOR() external view returns (bytes32)"
    ];

    const contract = new ethers.Contract(process.env.USDC_ADDRESS, abi, provider);
    const network = await provider.getNetwork();

    const name = await contract.name();
    const version = await contract.version();
    const chainId = Number(network.chainId);

    console.log('📋 EIP-712 Domain Parameters for this contract:');
    console.log({
        name,
        version,
        chainId,
        verifyingContract: process.env.USDC_ADDRESS
    });

    // Calculate what the domain separator should be
    const domain = {
        name,
        version,
        chainId,
        verifyingContract: process.env.USDC_ADDRESS
    };

    const domainType = [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' }
    ];

    const calculated = ethers.TypedDataEncoder.hashDomain(domain);
    const onChain = await contract.DOMAIN_SEPARATOR();

    console.log('\n🔐 Domain Separator Check:');
    console.log(`   Calculated: ${calculated}`);
    console.log(`   On-chain:   ${onChain}`);
    console.log(`   Match:      ${calculated === onChain ? '✅' : '❌'}`);
}

getDomainFromContract().catch(console.error);