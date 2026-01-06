import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import OpenAI from 'openai';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// CoinGecko API Configuration
const apiKey = process.env.COINGECKO_API_KEY;
const proApiBaseURL = 'https://pro-api.coingecko.com/api/v3';
const publicApiBaseURL = 'https://api.coingecko.com/api/v3';

// OpenAI Configuration
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Create axios instances
const coingecko = axios.create({
  baseURL: publicApiBaseURL,
  headers: {
    'x-cg-demo-api-key': apiKey,
    'Accept': 'application/json'
  }
});

const coingeckoPro = axios.create({
  baseURL: proApiBaseURL,
  headers: {
    'x-cg-pro-api-key': apiKey,
    'Accept': 'application/json'
  }
});

/**
 * All 47 CoinGecko MCP Tools - Simplified
 * OpenAI will infer parameters from descriptions and CoinGecko API knowledge
 */
const tools = [
  // === CORE PRICE & MARKET DATA (9 tools) ===
  {
    type: 'function',
    function: {
      name: 'get_simple_price',
      description: 'Get current price of cryptocurrencies in any supported currencies',
      parameters: {
        type: 'object',
        properties: {
          ids: { type: 'string', description: 'Comma-separated coin IDs (e.g., bitcoin,ethereum)' },
          vs_currencies: { type: 'string', description: 'Comma-separated currencies (e.g., usd,eur)', default: 'usd' },
          include_market_cap: { type: 'boolean', default: false },
          include_24hr_vol: { type: 'boolean', default: false },
          include_24hr_change: { type: 'boolean', default: false },
          include_last_updated_at: { type: 'boolean', default: false }
        },
        required: ['ids']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_simple_supported_vs_currencies',
      description: 'Get list of supported vs currencies',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_id_simple_token_price',
      description: 'Get token price by contract address',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Asset platform ID (e.g., ethereum)' },
          contract_addresses: { type: 'string', description: 'Comma-separated contract addresses' },
          vs_currencies: { type: 'string', default: 'usd' }
        },
        required: ['id', 'contract_addresses']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_coins_markets',
      description: 'Get list of coins with market data, ordered by market cap',
      parameters: {
        type: 'object',
        properties: {
          vs_currency: { type: 'string', default: 'usd' },
          ids: { type: 'string', description: 'Filter by coin IDs (comma-separated)' },
          category: { type: 'string', description: 'Filter by category' },
          order: { type: 'string', default: 'market_cap_desc' },
          per_page: { type: 'integer', default: 100, maximum: 250 },
          page: { type: 'integer', default: 1 },
          sparkline: { type: 'boolean', default: false }
        },
        required: ['vs_currency']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_id_coins',
      description: 'Get detailed data for a coin including description, links, market data',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Coin ID (e.g., bitcoin)' },
          localization: { type: 'boolean', default: true },
          tickers: { type: 'boolean', default: true },
          market_data: { type: 'boolean', default: true },
          community_data: { type: 'boolean', default: true },
          developer_data: { type: 'boolean', default: true }
        },
        required: ['id']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_coins_top_gainers_losers',
      description: 'Get top 30 gainers and losers coins by price change in 24h (PRO)',
      parameters: {
        type: 'object',
        properties: {
          vs_currency: { type: 'string', default: 'usd' },
          duration: { type: 'string', enum: ['1h', '24h', '7d', '14d', '30d', '60d', '1y'], default: '24h' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_new_coins_list',
      description: 'Get latest 200 coins recently listed (PRO)',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_global',
      description: 'Get global cryptocurrency market data',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_coins_history',
      description: 'Get historical data for a coin on a specific date',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Coin ID' },
          date: { type: 'string', description: 'Date in dd-mm-yyyy format' },
          localization: { type: 'boolean', default: false }
        },
        required: ['id', 'date']
      }
    }
  },

  // === MARKET CHARTS & OHLC (4 tools) ===
  {
    type: 'function',
    function: {
      name: 'get_range_coins_market_chart',
      description: 'Get historical market data within a time range',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Coin ID' },
          vs_currency: { type: 'string', default: 'usd' },
          from: { type: 'integer', description: 'From timestamp (Unix)' },
          to: { type: 'integer', description: 'To timestamp (Unix)' }
        },
        required: ['id', 'from', 'to']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_range_coins_ohlc',
      description: 'Get OHLC chart within a time range',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Coin ID' },
          vs_currency: { type: 'string', default: 'usd' },
          from: { type: 'integer', description: 'From timestamp (Unix)' },
          to: { type: 'integer', description: 'To timestamp (Unix)' }
        },
        required: ['id', 'from', 'to']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_range_contract_coins_market_chart',
      description: 'Get historical market data for a token by contract address',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Asset platform (e.g., ethereum)' },
          contract_address: { type: 'string', description: 'Token contract address' },
          vs_currency: { type: 'string', default: 'usd' },
          from: { type: 'integer', description: 'From timestamp' },
          to: { type: 'integer', description: 'To timestamp' }
        },
        required: ['id', 'contract_address', 'from', 'to']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_coins_contract',
      description: 'Get coin data by contract address',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Asset platform (e.g., ethereum)' },
          contract_address: { type: 'string', description: 'Token contract address' }
        },
        required: ['id', 'contract_address']
      }
    }
  },

  // === SEARCH & TRENDING (3 tools) ===
  {
    type: 'function',
    function: {
      name: 'get_search',
      description: 'Search for coins, exchanges, and categories',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' }
        },
        required: ['query']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_search_trending',
      description: 'Get trending search coins, NFTs, and categories',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'search_docs',
      description: 'Search CoinGecko API documentation',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Documentation search query' }
        },
        required: ['query']
      }
    }
  },

  // === EXCHANGES (3 tools) ===
  {
    type: 'function',
    function: {
      name: 'get_list_exchanges',
      description: 'List all exchanges with data',
      parameters: {
        type: 'object',
        properties: {
          per_page: { type: 'integer', default: 100 },
          page: { type: 'integer', default: 1 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_id_exchanges',
      description: 'Get exchange data by ID',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Exchange ID' }
        },
        required: ['id']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_exchanges_tickers',
      description: 'Get tickers from an exchange',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Exchange ID' },
          coin_ids: { type: 'string', description: 'Filter by coin IDs' },
          page: { type: 'integer', default: 1 }
        },
        required: ['id']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_range_exchanges_volume_chart',
      description: 'Get exchange volume chart data',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Exchange ID' },
          from: { type: 'integer', description: 'From timestamp' },
          to: { type: 'integer', description: 'To timestamp' }
        },
        required: ['id', 'from', 'to']
      }
    }
  },

  // === NFTs (4 tools) ===
  {
    type: 'function',
    function: {
      name: 'get_list_nfts',
      description: 'List all NFT collections',
      parameters: {
        type: 'object',
        properties: {
          order: { type: 'string', default: 'market_cap_usd_desc' },
          per_page: { type: 'integer', default: 100 },
          page: { type: 'integer', default: 1 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_id_nfts',
      description: 'Get NFT collection data by ID',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'NFT collection ID' }
        },
        required: ['id']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_markets_nfts',
      description: 'Get NFT market data (PRO)',
      parameters: {
        type: 'object',
        properties: {
          order: { type: 'string', default: 'market_cap_usd_desc' },
          per_page: { type: 'integer', default: 100 },
          page: { type: 'integer', default: 1 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_nfts_market_chart',
      description: 'Get NFT collection historical chart (PRO)',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'NFT collection ID' },
          days: { type: 'integer', description: 'Data up to number of days ago', default: 1 }
        },
        required: ['id']
      }
    }
  },

  // === CATEGORIES & PLATFORMS (3 tools) ===
  {
    type: 'function',
    function: {
      name: 'get_list_coins_categories',
      description: 'List all coin categories',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_asset_platforms',
      description: 'List all asset platforms (blockchains)',
      parameters: {
        type: 'object',
        properties: {
          filter: { type: 'string', description: 'Filter platforms (e.g., nft)' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_onchain_categories',
      description: 'List all onchain/DEX categories',
      parameters: { type: 'object', properties: {} }
    }
  },

  // === ONCHAIN/DEX DATA (21 tools) ===
  {
    type: 'function',
    function: {
      name: 'get_onchain_networks',
      description: 'Get list of supported networks for onchain data',
      parameters: {
        type: 'object',
        properties: {
          page: { type: 'integer', default: 1 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_networks_onchain_dexes',
      description: 'Get top DEXes on a network',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID (e.g., eth, bsc)' },
          page: { type: 'integer', default: 1 }
        },
        required: ['network']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_search_onchain_pools',
      description: 'Search for DEX pools',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query' },
          network: { type: 'string', description: 'Network filter' },
          page: { type: 'integer', default: 1 }
        },
        required: ['query']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_pools_networks_onchain_info',
      description: 'Get pool info by network and address',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Pool address' }
        },
        required: ['network', 'address']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_addresses_pools_networks_onchain_multi',
      description: 'Get multiple pools data',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          addresses: { type: 'string', description: 'Comma-separated pool addresses (max 30)' }
        },
        required: ['network', 'addresses']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_pools_networks_onchain_trades',
      description: 'Get recent trades for a pool',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Pool address' }
        },
        required: ['network', 'address']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_timeframe_pools_networks_onchain_ohlcv',
      description: 'Get OHLCV data for a pool',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Pool address' },
          timeframe: { type: 'string', enum: ['day', 'hour', 'minute'], default: 'day' },
          aggregate: { type: 'integer', description: 'Aggregate bars (e.g., 1 = 1 day)' },
          limit: { type: 'integer', default: 100, maximum: 1000 }
        },
        required: ['network', 'address', 'timeframe']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_networks_onchain_new_pools',
      description: 'Get new pools on a network',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          page: { type: 'integer', default: 1 }
        },
        required: ['network']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_network_networks_onchain_new_pools',
      description: 'Get latest new pools across all networks',
      parameters: {
        type: 'object',
        properties: {
          page: { type: 'integer', default: 1 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_pools_onchain_categories',
      description: 'Get pools by category',
      parameters: {
        type: 'object',
        properties: {
          category: { type: 'string', description: 'Category slug' },
          page: { type: 'integer', default: 1 }
        },
        required: ['category']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_pools_onchain_megafilter',
      description: 'Advanced pool filtering with multiple parameters (PRO)',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network filter' },
          min_liquidity_usd: { type: 'number', description: 'Minimum liquidity in USD' },
          max_liquidity_usd: { type: 'number', description: 'Maximum liquidity in USD' },
          min_volume_24h_usd: { type: 'number', description: 'Minimum 24h volume' },
          sort: { type: 'string', enum: ['h24_volume_usd_desc', 'reserve_in_usd_desc'], default: 'h24_volume_usd_desc' },
          page: { type: 'integer', default: 1 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_pools_onchain_trending_search',
      description: 'Get trending pool searches (PRO)',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_tokens_networks_onchain_info',
      description: 'Get token info by network and address',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Token address' }
        },
        required: ['network', 'address']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_addresses_tokens_networks_onchain_multi',
      description: 'Get multiple tokens data',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          addresses: { type: 'string', description: 'Comma-separated token addresses (max 30)' }
        },
        required: ['network', 'addresses']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_tokens_networks_onchain_pools',
      description: 'Get pools for a token',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Token address' },
          page: { type: 'integer', default: 1 }
        },
        required: ['network', 'address']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_tokens_networks_onchain_trades',
      description: 'Get recent trades for a token',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Token address' }
        },
        required: ['network', 'address']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_timeframe_tokens_networks_onchain_ohlcv',
      description: 'Get OHLCV data for a token',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Token address' },
          timeframe: { type: 'string', enum: ['day', 'hour', 'minute'], default: 'day' },
          aggregate: { type: 'integer', description: 'Aggregate bars' },
          limit: { type: 'integer', default: 100, maximum: 1000 }
        },
        required: ['network', 'address', 'timeframe']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_addresses_networks_simple_onchain_token_price',
      description: 'Get simple token price by address',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          addresses: { type: 'string', description: 'Token addresses (comma-separated)' }
        },
        required: ['network', 'addresses']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_tokens_networks_onchain_top_holders',
      description: 'Get top token holders (PRO)',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Token address' },
          page: { type: 'integer', default: 1 }
        },
        required: ['network', 'address']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_tokens_networks_onchain_holders_chart',
      description: 'Get token holders chart data (PRO)',
      parameters: {
        type: 'object',
        properties: {
          network: { type: 'string', description: 'Network ID' },
          address: { type: 'string', description: 'Token address' }
        },
        required: ['network', 'address']
      }
    }
  }
];

/**
 * Execute tool functions
 */
async function executeTool(toolName, args) {
  try {
    const client = coingecko; // Use pro client for PRO endpoints if needed

    switch (toolName) {
      // Simple Price APIs
      case 'get_simple_price':
        return await client.get('/simple/price', { params: args }).then(r => r.data);

      case 'get_simple_supported_vs_currencies':
        return await client.get('/simple/supported_vs_currencies').then(r => r.data);

      case 'get_id_simple_token_price':
        return await client.get(`/simple/token_price/${args.id}`, {
          params: { contract_addresses: args.contract_addresses, vs_currencies: args.vs_currencies }
        }).then(r => r.data);

      // Coins APIs
      case 'get_coins_markets':
        return await client.get('/coins/markets', { params: args }).then(r => r.data);

      case 'get_id_coins':
        return await client.get(`/coins/${args.id}`, { params: args }).then(r => r.data);

      case 'get_coins_top_gainers_losers':
        return await coingeckoPro.get('/coins/top_gainers_losers', { params: args }).then(r => r.data);

      case 'get_new_coins_list':
        return await coingeckoPro.get('/coins/list/new').then(r => r.data);

      case 'get_coins_history':
        return await client.get(`/coins/${args.id}/history`, { params: { date: args.date } }).then(r => r.data);

      case 'get_coins_contract':
        return await client.get(`/coins/${args.id}/contract/${args.contract_address}`).then(r => r.data);

      // Market Charts
      case 'get_range_coins_market_chart':
        return await client.get(`/coins/${args.id}/market_chart/range`, {
          params: { vs_currency: args.vs_currency, from: args.from, to: args.to }
        }).then(r => r.data);

      case 'get_range_coins_ohlc':
        return await client.get(`/coins/${args.id}/ohlc/range`, {
          params: { vs_currency: args.vs_currency, from: args.from, to: args.to }
        }).then(r => r.data);

      case 'get_range_contract_coins_market_chart':
        return await client.get(`/coins/${args.id}/contract/${args.contract_address}/market_chart/range`, {
          params: { vs_currency: args.vs_currency, from: args.from, to: args.to }
        }).then(r => r.data);

      // Global
      case 'get_global':
        return await client.get('/global').then(r => r.data);

      // Search
      case 'get_search':
        return await client.get('/search', { params: { query: args.query } }).then(r => r.data);

      case 'get_search_trending':
        return await client.get('/search/trending').then(r => r.data);

      case 'search_docs':
        return { message: 'Documentation search - visit https://docs.coingecko.com' };

      // Exchanges
      case 'get_list_exchanges':
        return await client.get('/exchanges', { params: args }).then(r => r.data);

      case 'get_id_exchanges':
        return await client.get(`/exchanges/${args.id}`).then(r => r.data);

      case 'get_exchanges_tickers':
        return await client.get(`/exchanges/${args.id}/tickers`, { params: args }).then(r => r.data);

      case 'get_range_exchanges_volume_chart':
        return await client.get(`/exchanges/${args.id}/volume_chart/range`, {
          params: { from: args.from, to: args.to }
        }).then(r => r.data);

      // NFTs
      case 'get_list_nfts':
        return await client.get('/nfts/list', { params: args }).then(r => r.data);

      case 'get_id_nfts':
        return await client.get(`/nfts/${args.id}`).then(r => r.data);

      case 'get_markets_nfts':
        return await coingeckoPro.get('/nfts/markets', { params: args }).then(r => r.data);

      case 'get_nfts_market_chart':
        return await coingeckoPro.get(`/nfts/${args.id}/market_chart`, { params: { days: args.days } }).then(r => r.data);

      // Categories
      case 'get_list_coins_categories':
        return await client.get('/coins/categories/list').then(r => r.data);

      case 'get_asset_platforms':
        return await client.get('/asset_platforms', { params: args }).then(r => r.data);

      // Onchain/DEX APIs
      case 'get_onchain_networks':
        return await client.get('/onchain/networks', { params: args }).then(r => r.data);

      case 'get_onchain_categories':
        return await client.get('/onchain/categories').then(r => r.data);

      case 'get_networks_onchain_dexes':
        return await client.get(`/onchain/networks/${args.network}/dexes`, { params: args }).then(r => r.data);

      case 'get_search_onchain_pools':
        return await client.get('/onchain/search/pools', { params: args }).then(r => r.data);

      case 'get_pools_networks_onchain_info':
        return await client.get(`/onchain/networks/${args.network}/pools/${args.address}`).then(r => r.data);

      case 'get_addresses_pools_networks_onchain_multi':
        return await client.get(`/onchain/networks/${args.network}/pools/multi/${args.addresses}`).then(r => r.data);

      case 'get_pools_networks_onchain_trades':
        return await client.get(`/onchain/networks/${args.network}/pools/${args.address}/trades`).then(r => r.data);

      case 'get_timeframe_pools_networks_onchain_ohlcv':
        return await client.get(`/onchain/networks/${args.network}/pools/${args.address}/ohlcv/${args.timeframe}`, {
          params: { aggregate: args.aggregate, limit: args.limit }
        }).then(r => r.data);

      case 'get_networks_onchain_new_pools':
        return await client.get(`/onchain/networks/${args.network}/new_pools`, { params: args }).then(r => r.data);

      case 'get_network_networks_onchain_new_pools':
        return await client.get('/onchain/networks/new_pools', { params: args }).then(r => r.data);

      case 'get_pools_onchain_categories':
        return await client.get(`/onchain/categories/${args.category}/pools`, { params: args }).then(r => r.data);

      case 'get_pools_onchain_megafilter':
        return await coingeckoPro.get('/onchain/pools/megafilter', { params: args }).then(r => r.data);

      case 'get_pools_onchain_trending_search':
        return await coingeckoPro.get('/onchain/pools/trending_search').then(r => r.data);

      case 'get_tokens_networks_onchain_info':
        return await client.get(`/onchain/networks/${args.network}/tokens/${args.address}`).then(r => r.data);

      case 'get_addresses_tokens_networks_onchain_multi':
        return await client.get(`/onchain/networks/${args.network}/tokens/multi/${args.addresses}`).then(r => r.data);

      case 'get_tokens_networks_onchain_pools':
        return await client.get(`/onchain/networks/${args.network}/tokens/${args.address}/pools`, { params: args }).then(r => r.data);

      case 'get_tokens_networks_onchain_trades':
        return await client.get(`/onchain/networks/${args.network}/tokens/${args.address}/trades`).then(r => r.data);

      case 'get_timeframe_tokens_networks_onchain_ohlcv':
        return await client.get(`/onchain/networks/${args.network}/tokens/${args.address}/ohlcv/${args.timeframe}`, {
          params: { aggregate: args.aggregate, limit: args.limit }
        }).then(r => r.data);

      case 'get_addresses_networks_simple_onchain_token_price':
        return await client.get(`/onchain/simple/networks/${args.network}/token_price/${args.addresses}`).then(r => r.data);

      case 'get_tokens_networks_onchain_top_holders':
        return await coingeckoPro.get(`/onchain/networks/${args.network}/tokens/${args.address}/top_holders`, { params: args }).then(r => r.data);

      case 'get_tokens_networks_onchain_holders_chart':
        return await coingeckoPro.get(`/onchain/networks/${args.network}/tokens/${args.address}/holders_chart`).then(r => r.data);

      default:
        return { error: `Unknown tool: ${toolName}` };
    }
  } catch (error) {
    return {
      error: error.response?.data?.error || error.message,
      status: error.response?.status
    };
  }
}

/**
 * Chat endpoint with OpenAI
 */
app.post('/chat', async (req, res) => {
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({
      success: false,
      error: 'Message is required'
    });
  }

  try {
    const messages = [
      {
        role: 'system',
        content: 'You are a helpful cryptocurrency assistant with access to comprehensive CoinGecko data including prices, market data, NFTs, DEX/onchain data, and more. Use the available tools to provide accurate, real-time information.'
      },
      {
        role: 'user',
        content: message
      }
    ];

    let response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: messages,
      tools: tools,
      tool_choice: 'auto'
    });

    let assistantMessage = response.choices[0].message;
    const toolsUsed = [];

    // Handle tool calls
    while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
      messages.push(assistantMessage);

      for (const toolCall of assistantMessage.tool_calls) {
        const functionName = toolCall.function.name;
        const functionArgs = JSON.parse(toolCall.function.arguments);

        toolsUsed.push(functionName);
        console.log(`Calling: ${functionName}`, functionArgs);

        const toolResult = await executeTool(functionName, functionArgs);

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(toolResult)
        });
      }

      response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: messages,
        tools: tools,
        tool_choice: 'auto'
      });

      assistantMessage = response.choices[0].message;
    }

    res.json({
      success: true,
      response: assistantMessage.content,
      tools_used: [...new Set(toolsUsed)]
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * List all available tools
 */
app.get('/tools', (req, res) => {
  res.json({
    total_tools: tools.length,
    tools: tools.map(t => ({
      name: t.function.name,
      description: t.function.description,
      parameters: Object.keys(t.function.parameters.properties || {})
    }))
  });
});

/**
 * Get just tool names as simple array
 */
app.get('/tools/names', (req, res) => {
  res.json({
    total: tools.length,
    tools: tools.map(t => t.function.name)
  });
});

/**
 * Get tool details by name
 */
app.get('/tools/:name', (req, res) => {
  const tool = tools.find(t => t.function.name === req.params.name);
  if (!tool) {
    return res.status(404).json({ error: 'Tool not found' });
  }
  res.json(tool.function);
});

/**
 * Root endpoint
 */
app.get('/', (req, res) => {
  res.json({
    message: 'CoinGecko Full MCP Server',
    version: '2.0.0',
    description: 'Complete CoinGecko API with 47 MCP tools and OpenAI integration',
    total_tools: tools.length,
    endpoints: {
      chat: 'POST /chat - Chat with AI assistant',
      tools: 'GET /tools - List all 47 tools',
      tool_detail: 'GET /tools/:name - Get tool details',
      health: 'GET /health - Server health check'
    },
    categories: {
      'Core Price & Market': 9,
      'Charts & OHLC': 4,
      'Search & Trending': 3,
      'Exchanges': 4,
      'NFTs': 4,
      'Categories & Platforms': 3,
      'Onchain/DEX Data': 21
    },
    example: {
      message: 'What are the top 5 cryptocurrencies and show me trending DEX pools on Ethereum'
    }
  });
});

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    coingecko_api: apiKey ? 'configured' : 'missing',
    openai_api: process.env.OPENAI_API_KEY ? 'configured' : 'missing',
    total_tools: tools.length,
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n CoinGecko Full MCP Server running on http://localhost:${PORT}`);
  console.log(`\n Total Tools: ${tools.length}`);
  console.log(`\n Endpoints:`);
  console.log(`   POST /chat - AI-powered chat`);
  console.log(`   GET  /tools - List all tools`);
  console.log(`   GET  /tools/:name - Tool details`);
  console.log(`   GET  /health - Health check`);
  console.log(`\n API Keys:`);
  console.log(`   CoinGecko: ${apiKey ? 'Yes' : 'No'}`);
  console.log(`   OpenAI: ${process.env.OPENAI_API_KEY ? 'Yes' : 'No'}`);
  console.log(`\n Try: POST /chat with { "message": "What's Bitcoin price?" }\n`);
});
