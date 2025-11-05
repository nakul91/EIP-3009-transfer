# USDC EIP-3009 Transfer with Authorization

This project demonstrates **gasless USDC transfers** using EIP-3009 "Transfer with Authorization". Alice can send USDC to Bob without holding any ETH, while Cindy (the relayer) pays the gas fees.

## 🔍 How It Works

1. **Alice** (no ETH needed) signs a transfer authorization using EIP-712
2. **Alice** sends the signed authorization to Cindy's API
3. **Cindy** (relayer with ETH) broadcasts the transaction and pays gas
4. **Bob** receives USDC directly

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your private keys and RPC URL
```

### 3. Start Cindy's Relay Server
```bash
npm run cindy
```

### 4. Send Transfer (Alice)
```bash
# In another terminal
npm run alice 10.5
```

## 📁 Project Structure

```
├── alice/
│   └── sign-authorization.js   # Alice signs transfer authorizations
├── cindy/
│   └── relay-server.js        # Cindy's relay API server
├── test/
│   └── example.js             # Examples and testing utilities
├── .env                       # Environment configuration
└── package.json               # Dependencies and scripts
```

## 🔧 Configuration

### Environment Variables (.env)
```bash
# Alice's private key (no ETH needed)
ALICE_PRIVATE_KEY=0x...

# Cindy's private key (needs ETH for gas)
CINDY_PRIVATE_KEY=0x...

# Bob's address (recipient)
BOB_ADDRESS=0x...

# Ethereum RPC URL
RPC_URL=https://mainnet.infura.io/v3/YOUR_KEY

# USDC Contract (Mainnet)
USDC_ADDRESS=0xA0b86a33E6441eE7Cc34e0bC4b1acb14b6b88B4f

# Server port
PORT=3000
```

## 🎯 Usage Examples

### Alice: Sign and Send Transfer
```bash
# Send 10.5 USDC to Bob
npm run alice 10.5

# Send to custom relay server
npm run alice 10.5 http://localhost:3001
```

### Cindy: Start Relay Server
```bash
npm run cindy
```

### Test the Implementation
```bash
# Run basic example
npm test

# Test signature verification
npm test verify

# Generate mock wallet data
npm test mock
```

## 🌐 API Endpoints

### POST /transfer
Submit a transfer authorization for relay.

**Request:**
```json
{
  "authorization": {
    "from": "0x...",
    "to": "0x...",
    "value": "1000000",
    "validAfter": 1640995200,
    "validBefore": 1640998800,
    "nonce": "0x..."
  },
  "signature": {
    "r": "0x...",
    "s": "0x...",
    "v": 27
  }
}
```

**Response:**
```json
{
  "success": true,
  "txHash": "0x...",
  "explorer": "https://etherscan.io/tx/0x..."
}
```

### GET /status
Check relay server status and balances.

### GET /balance/:address
Check USDC balance for an address.

## 🔐 Security Features

- **EIP-712 Typed Signatures**: Prevents signature replay across different contracts/chains
- **Random Nonces**: Each authorization uses a unique 32-byte nonce
- **Time Bounds**: Authorizations have `validAfter` and `validBefore` timestamps
- **Domain Separation**: Signatures are bound to specific USDC contract and chain
- **Signature Validation**: Server verifies all signatures before broadcasting

## 🚨 Important Notes

- **Mainnet Only**: This example uses mainnet USDC (EIP-3009 compatible)
- **Gas Requirements**: Cindy needs ETH for gas (~0.01 ETH recommended)
- **USDC Balance**: Alice needs USDC balance to send
- **Network Fees**: Consider current gas prices for cost-effective relaying
- **Polygon Incompatibility**: Bridged USDC on Polygon uses different EIP-712 structure

## 🧪 Testing

The project includes comprehensive testing utilities:

- Signature generation and verification
- EIP-712 typed data structure validation
- Mock wallet generation for testing
- End-to-end flow simulation

## 📚 Technical Details

### EIP-712 Domain
```javascript
{
  name: 'USD Coin',
  version: '2',
  chainId: 1,
  verifyingContract: '0xA0b86a33E6441eE7Cc34e0bC4b1acb14b6b88B4f'
}
```

### Transfer Authorization Type
```javascript
{
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' }
  ]
}
```

## 🔗 References

- [EIP-3009 Specification](https://eips.ethereum.org/EIPS/eip-3009)
- [EIP-712 Typed Data](https://eips.ethereum.org/EIPS/eip-712)
- [USDC Contract](https://etherscan.io/address/0xa0b86a33e6441ee7cc34e0bc4b1acb14b6b88b4f)
- [Centre Fiat Token](https://github.com/centrehq/centre-tokens)