const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const path = require('path');
const killPort = require('kill-port');
const { ethers } = require('ethers');

require('dotenv').config();

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 3001;

const checkPort = async (port, maxPort = 65535) => {

    if (port > maxPort) {
        throw new Error("No available ports found");
    }

    try {
        await killPort(port, "tcp");
        await killPort(port, "udp");
        return port;
    } catch (err) {
        return checkPort(port + 1, maxPort);
    }
};

(async () => {
    const safePort = await checkPort(PORT);
    const getPort = (await import('get-port')).default; // dynamic import
    const final_port = await getPort({ port: safePort });

    console.log(`Port ${final_port} is free. Ready to start server.`);

    // Middleware
    app.use(cors({ origin: `http://localhost:${final_port}` }));
    app.use(express.json());
    app.use(morgan('dev'));

    // Routes
    app.use('/api/items', require('./routes/items'));
    app.use('/api/stats', require('./routes/stats'));

    require('./config/dbHandler.js').connect();

    /**
     * @route    [GET] /api/SundayApiTest
     * @desc     Fetches the ETH balance and latest block number from the
     *           Ethereum mainnet using a public RPC provider. Reads data from
     *           the Ethereum Foundation's public address as a live on-chain
     *           data source.
     * @author   [Sunday Ihiechukwu]
     * @access   [public]
     * @param    {Request}  req  - Express request object. [Describe relevant body/query/params fields]
     * @param    {Response} res  - Express response object.
     * @returns  {JSON} {Address, balanceETH, blockNumber}
     * @throws   500 on RPC or network failure
     *
     * @example
     * // Example request
     * curl http://localhost:3039/api/SundayApiTest
     *
     * // Example response
     * {
     *   "address": "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe",
     *   "balanceETH": "10774.45",
     *   "blockNumber": 25051766
     * }
     */
    app.get('/api/SundayApiTest', async (req, res) => {
        try {
            const provider = new ethers.JsonRpcProvider(
                'https://ethereum-rpc.publicnode.com'
            );

            // Ethereum Foundation's well-known public address
            const EF_ADDRESS = '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe';

            const [balanceWei, blockNumber] = await Promise.all([
                provider.getBalance(EF_ADDRESS),
                provider.getBlockNumber(),
            ]);

            const balanceETH = parseFloat(ethers.formatEther(balanceWei)).toFixed(2);

            const result = {
                address: EF_ADDRESS,
                balanceETH,
                blockNumber,
            };

            // Print result to console
            console.log('SundayApiTest result:', result);

            res.json(result);
        } catch (err) {
            console.error('SundayApiTest error:', err.message);
            res.status(500).json({ error: 'Failed to fetch blockchain data' });
        }
    });


    // Serve static files in production
    if (process.env.NODE_ENV === 'production') {
        app.use(express.static('client/build'));
        app.get('*', (req, res) => {
            res.sendFile(path.resolve(__dirname, 'client', 'build', 'index.html'));
        });
    }

    // Start server
    app.listen(final_port, () => {
        console.log(`Backend running on http://localhost:${final_port}`);
    });
})();