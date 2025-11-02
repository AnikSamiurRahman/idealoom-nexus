# IdeaLoom Nexus Frontend - Deployment Guide

## Prerequisites

- Node.js 20+
- Static web server (nginx, Apache, or similar)

## Build

```bash
npm run build
```

This generates the `out/` directory with static files.

## Web Server Configuration

### Required Headers for FHEVM (WASM Support)

The frontend uses WebAssembly from `@zama-fhe/relayer-sdk`, which requires specific security headers:

#### Nginx Configuration

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /path/to/idealoom-nexus-frontend/out;
    index index.html;

    # Required headers for WASM
    add_header Cross-Origin-Opener-Policy "same-origin" always;
    add_header Cross-Origin-Embedder-Policy "require-corp" always;

    # WASM file configuration
    location ~* \.wasm$ {
        add_header Content-Type "application/wasm";
        add_header Cross-Origin-Embedder-Policy "require-corp" always;
    }

    # Handle Next.js routing
    location / {
        try_files $uri $uri/ $uri.html =404;
    }
}
```

#### Apache Configuration

Add to `.htaccess` in the `out/` directory:

```apache
# Required headers for WASM
Header set Cross-Origin-Opener-Policy "same-origin"
Header set Cross-Origin-Embedder-Policy "require-corp"

# WASM file configuration
<FilesMatch "\.(wasm)$">
    Header set Content-Type "application/wasm"
</FilesMatch>
```

## Development

### Mock Mode (Local Hardhat)

```bash
# Terminal 1: Start Hardhat node
cd ../fhevm-hardhat-template
npx hardhat node

# Terminal 2: Deploy contracts
cd ../fhevm-hardhat-template
npx hardhat deploy --network localhost

# Terminal 3: Start frontend
cd idealoom-nexus-frontend
npm run dev:mock
```

### Production Mode (Sepolia)

```bash
npm run dev
```

Connect MetaMask to Sepolia testnet.

## Environment Variables

No environment variables needed. The app detects the network from MetaMask's `chainId`:

- `31337`: Local Hardhat (Mock mode)
- `11155111`: Sepolia testnet (Production mode)

## Troubleshooting

### "WebAssembly.Memory(): could not allocate memory"

**Cause**: Missing COOP/COEP headers.

**Solution**:
1. **Development**: The middleware (`middleware.ts`) handles this automatically
2. **Production**: Configure your web server with the headers above

### "fhevm_relayerMetadata does not exist"

**Cause**: Connecting to Sepolia but Hardhat node is not running, or vice versa.

**Solution**: 
- For Mock mode: Ensure Hardhat node is running (`npx hardhat node`)
- For Sepolia: Switch MetaMask to Sepolia network

## Static Export Limitations

- No server-side rendering (SSR)
- No API routes
- Headers must be set at web server level

See [Next.js Static Exports](https://nextjs.org/docs/app/building-your-application/deploying/static-exports) for details.

## FHEVM Version

- FHEVM Solidity: v0.9.1
- Relayer SDK: v0.3.0-5
- Mock Utils: v0.3.0-1

## Support

For FHEVM issues, see:
- [Zama Documentation](https://docs.zama.ai/fhevm)
- [Discord](https://discord.fhe.org)

