
export type Timeframe = '15m' | '1h' | '4h' | '1d';

export interface Kline {
  openTime: number;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  closeTime: number;
  quoteAssetVolume: string;
  numberOfTrades: number;
  takerBuyBaseAssetVolume: string;
  takerBuyQuoteAssetVolume: string;
  ignore: string;
}

export interface MacdData {
  macdLine: number[];
  signalLine: number[];
  histogram: number[];
  crossStatus: string;
  signalDirection: string;
}

export interface FuturesData {
  futuresPrice: number;
  futuresPriceChange: number;
  futuresVolumeUsdt: number;
  fundingRate: number;
  openInterest: number;
  buyVolumePercent: number;
  sellVolumePercent: number;
  marketType: 'SPOT' | 'FUTURES_ONLY' | 'UNKNOWN';
  openInterestChange?: number;
}

export interface ProcessedCoinData {
  symbol: string;
  rsi: number;
  price: number;
  priceChange: number;
  volumeChange: number;
  macd: MacdData;
  futures: FuturesData;
  signal: string;
  recommendation: string;
  confluence: string;
  signalColor: string;
  recommendationStrength: number;
}

export interface FullMarketData {
  [key: string]: ProcessedCoinData;
}

export interface OIAnalysis {
  text: string;
  color: string;
  strength: number; // For sorting
}

export interface MultiTimeframeCoinData {
  symbol: string;
  price: number;
  priceChange: number;
  confluenceCount: number;
  baseRecommendation: string;
  baseSignalColor: string;
  futuresVolumeUsdt: number;
  fundingRate?: number;
  timeframeData: {
    [key in Timeframe]?: ProcessedCoinData;
  };
  oiAnalysis?: OIAnalysis;
  generalComment?: string;
}