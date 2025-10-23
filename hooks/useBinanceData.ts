import { useState, useEffect, useCallback, useRef } from 'react';
import { Timeframe, FullMarketData, ProcessedCoinData } from '../types';
import * as binanceService from '../services/binanceService';
import * as taService from '../services/technicalAnalysisService';

const timeframes: Timeframe[] = ['15m', '1h', '4h', '1d'];
const KLINES_LIMIT = 100;

export const useBinanceData = () => {
  const [marketData, setMarketData] = useState<Record<Timeframe, FullMarketData>>({
    '15m': {}, '1h': {}, '4h': {}, '1d': {}
  });
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
 
  const fetchData = useCallback(async () => {
    setLoading(true);
    console.log("Fetching data with timeframe-specific OI history...");
    
    // 1. Fetch all base data that can be retrieved in bulk
    const symbols = await binanceService.getFuturesSymbols();
    const tickers = await binanceService.get24hrTicker();
    const premiumIndexes = await binanceService.getPremiumIndex();
    
    // 2. Fetch current Open Interest data sequentially for the main value
    const openInterestData: { [symbol: string]: { openInterest: string } | null } = {};
    for (const symbol of symbols) {
      const oi = await binanceService.getOpenInterest(symbol);
      openInterestData[symbol] = oi;
      await new Promise(resolve => setTimeout(resolve, 30)); 
    }
    console.log("Successfully fetched all current Open Interest data.");

    const newData: Record<Timeframe, FullMarketData> = {
        '15m': {}, '1h': {}, '4h': {}, '1d': {}
    };

    const processSymbolKlineData = async (symbol: string) => {
        const tickerData = tickers[symbol];
        const premiumIndexData = premiumIndexes[symbol];
        const oiData = openInterestData[symbol];

        if (!tickerData) return;

        const baseFuturesData = binanceService.assembleFuturesData(
            tickerData,
            premiumIndexData,
            oiData
        );

        for (const tf of timeframes) {
            // Fetch klines and OI history in parallel for the current timeframe
            const [klines, oiHistory] = await Promise.all([
                binanceService.getKlines(symbol, tf, KLINES_LIMIT),
                binanceService.getOpenInterestHistory(symbol, tf, 2) // Fetch last 2 periods for change calc
            ]);
            
            if (klines.length < 35) continue;

            // Calculate timeframe-specific OI change
            let openInterestChangeForTf: number | undefined = undefined;
            if (oiHistory && oiHistory.length === 2) {
                const latestOI = parseFloat(oiHistory[1].sumOpenInterestValue);
                const previousOI = parseFloat(oiHistory[0].sumOpenInterestValue);
                if (previousOI > 0 && isFinite(latestOI) && isFinite(previousOI)) {
                    openInterestChangeForTf = ((latestOI - previousOI) / previousOI) * 100;
                }
            }

            const closePrices = klines.map(k => parseFloat(k.close));
            const quoteVolumes = klines.map(k => parseFloat(k.quoteAssetVolume));
            
            const rsi = taService.calculateRsi(closePrices);
            const macd = taService.calculateMacd(closePrices);
            
            if (rsi === null || !isFinite(rsi) || macd === null) continue;

            const currentPrice = closePrices[closePrices.length - 1];
            const prevVolume = quoteVolumes.length > 1 ? quoteVolumes[quoteVolumes.length - 2] : 0;
            const currentVolume = quoteVolumes[quoteVolumes.length-1];
            const volumeChange = prevVolume > 0 ? ((currentVolume - prevVolume) / prevVolume) * 100 : 0;
            
            const { signal, recommendation, color, strength } = taService.analyzeTrendAndSignal(rsi, baseFuturesData.futuresPriceChange);
            const confluence = taService.getRsiMacdConfluence(rsi, macd);

            const processedData: ProcessedCoinData = {
                symbol,
                rsi,
                price: currentPrice,
                priceChange: baseFuturesData.futuresPriceChange,
                volumeChange,
                macd,
                futures: { 
                    ...baseFuturesData,
                    openInterestChange: openInterestChangeForTf
                },
                signal,
                recommendation,
                confluence,
                signalColor: color,
                recommendationStrength: strength,
            };

            newData[tf][symbol] = processedData;
        }
    };
    
    // 3. Process all data for symbols in batches
    const batchSize = 10;
    for (let i = 0; i < symbols.length; i += batchSize) {
        const batch = symbols.slice(i, i + batchSize);
        await Promise.all(batch.map(processSymbolKlineData));
    }

    setMarketData(newData);
    setLastUpdated(new Date());
    setLoading(false);
    console.log("Data fetch complete. OI data is now timeframe-specific and correct.");
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5 * 60 * 1000); // Refresh every 5 minutes
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { marketData, loading, lastUpdated, fetchData };
};