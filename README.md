# CoinGecko MCP Server

A Model Context Protocol (MCP) server for CoinGecko cryptocurrency data.


## Prerequisites

- Node.js 18 or higher
- CoinGecko API key ([Get one here](https://www.coingecko.com/en/api/pricing))

## Installation

1. Install dependencies:
```bash
npm install
```

2. Configure your API key:
   - Open the `.env` file
   - Replace `your_api_key_here` with your actual CoinGecko API key
   - Set `COINGECKO_ENVIRONMENT` to either `demo` or `pro` (depending on your API plan)

```env
COINGECKO_API_KEY=your_actual_api_key
COINGECKO_ENVIRONMENT=demo
PORT=3000
```

## Running the Server

Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

The server will start on `http://localhost:3000`

## Using the Chat Interface

Once the server is running, open your browser and go to:

```
http://localhost:3000
```


## Resources

- [CoinGecko API Documentation](https://www.coingecko.com/en/api/documentation)
- [CoinGecko MCP Server Docs](https://docs.coingecko.com/docs/mcp-server)
- [Model Context Protocol](https://modelcontextprotocol.io/)
