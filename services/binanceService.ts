import { Kline, FuturesData } from '../types';

const API_BASE = 'https://fapi.binance.com'; // Using futures API for symbols and klines

export const getFuturesSymbols = async (limit = 75): Promise<string[]> => {
  try {
    const response = await fetch(`${API_BASE}/fapi/v1/exchangeInfo`);
    if (!response.ok) {
      throw new Error(`Binance API error: ${response.statusText}`);
    }
    const data = await response.json();
    const symbols = data.symbols
      .filter((s: any) => 
        s.symbol.endsWith('USDT') && 
        s.status === 'TRADING' &&
        s.contractType === 'PERPETUAL' &&
        !s.symbol.includes('_') &&
        !s.symbol.match(/UP|DOWN|BEAR|BULL/)
      )
      .map((s: any) => s.symbol)
      .slice(0, limit);
    return symbols;
  } catch (error) {
    console.error("Failed to fetch symbols:", error);
    return [];
  }
};

export const getKlines = async (symbol: string, interval: string, limit: number): Promise<Kline[]> => {
  try {
    const response = await fetch(`${API_BASE}/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`);
    if (!response.ok) {
        return [];
    }
    const data = await response.json();
    // Map array to Kline object
    return data.map((d: any) => ({
        openTime: d[0],
        open: d[1],
        high: d[2],
        low: d[3],
        close: d[4],
        volume: d[5],
        closeTime: d[6],
        quoteAssetVolume: d[7],
        numberOfTrades: d[8],
        takerBuyBaseAssetVolume: d[9],
        takerBuyQuoteAssetVolume: d[10],
        ignore: d[11]
    }));
  } catch (error) {
    // console.error(`Failed to fetch klines for ${symbol}:`, error);
    return [];
  }
};

export const get24hrTicker = async () => {
    try {
        const response = await fetch(`${API_BASE}/fapi/v1/ticker/24hr`);
        if (!response.ok) {
            throw new Error(`Binance API error: ${response.statusText}`);
        }
        const data = await response.json();
        return data.reduce((acc: any, ticker: any) => {
            acc[ticker.symbol] = ticker;
            return acc;
        }, {});
    } catch (error) {
        console.error("Failed to fetch 24hr ticker:", error);
        return {};
    }
};

export const getPremiumIndex = async (): Promise<{ [symbol: string]: { lastFundingRate: string } }> => {
    try {
        const response = await fetch(`${API_BASE}/fapi/v1/premiumIndex`);
        if (!response.ok) return {};
        const data = await response.json();
        return data.reduce((acc: any, item: any) => {
          acc[item.symbol] = item;
          return acc;
        }, {})

    } catch (e) {
        return {};
    }
}

export const getOpenInterest = async (symbol: string): Promise<{ openInterest: string } | null> => {
    try {
        const response = await fetch(`${API_BASE}/fapi/v1/openInterest?symbol=${symbol}`);
        if (!response.ok) return null;
        return await response.json();
    } catch(e) {
        return null;
    }
}

export const getOpenInterestHistory = async (symbol: string, period: string, limit: number): Promise<{ sumOpenInterestValue: string }[] | null> => {
    try {
        const response = await fetch(`${API_BASE}/futures/data/openInterestHist?symbol=${symbol}&period=${period}&limit=${limit}`);
        if (!response.ok) return null;
        return await response.json();
    } catch (e) {
        // console.error(`Failed to fetch OI history for ${symbol}`, e);
        return null;
    }
};


export const assembleFuturesData = (
    tickerData: any, 
    premiumIndexData: { lastFundingRate: string } | null,
    openInterestData: { openInterest: string } | null
): FuturesData => {
  const priceChange = parseFloat(tickerData?.priceChangePercent || '0');
  let buyVolumePercent = 50 + Math.max(-30, Math.min(30, priceChange * 2));

  return {
    futuresPrice: parseFloat(tickerData?.lastPrice || '0'),
    futuresPriceChange: priceChange,
    futuresVolumeUsdt: parseFloat(tickerData?.quoteVolume || '0'),
    fundingRate: parseFloat(premiumIndexData?.lastFundingRate || '0'),
    openInterest: parseFloat(openInterestData?.openInterest || '0'),
    buyVolumePercent: buyVolumePercent,
    sellVolumePercent: 100 - buyVolumePercent,
    marketType: 'FUTURES_ONLY',
  };
};