import { MacdData, MultiTimeframeCoinData, OIAnalysis, Timeframe } from '../types';

const calculateEma = (prices: number[], period: number): number[] => {
  const k = 2 / (period + 1);
  const emaArray = new Array(prices.length).fill(0);
  if (prices.length < period) return emaArray;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += prices[i];
  }
  emaArray[period - 1] = sum / period;

  for (let i = period; i < prices.length; i++) {
    emaArray[i] = (prices[i] * k) + (emaArray[i - 1] * (1 - k));
  }
  return emaArray;
};

export const calculateRsi = (prices: number[], period = 14): number | null => {
  if (prices.length <= period) return null;

  const changes = prices.slice(1).map((price, i) => price - prices[i]);
  const gains = changes.map(change => (change > 0 ? change : 0));
  const losses = changes.map(change => (change < 0 ? -change : 0));

  let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < gains.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
  }
  
  if (avgLoss === 0) return 100;

  const rs = avgGain / avgLoss;
  const rsi = 100 - (100 / (1 + rs));

  return rsi;
};

export const calculateMacd = (prices: number[], fast = 12, slow = 26, signal = 9): MacdData | null => {
  if (prices.length < slow + signal) return null;

  const emaFast = calculateEma(prices, fast);
  const emaSlow = calculateEma(prices, slow);
  
  const macdLine = emaFast.map((val, i) => val - emaSlow[i]);
  const signalLine = calculateEma(macdLine, signal);
  const histogram = macdLine.map((val, i) => val - signalLine[i]);

  const prevDiff = macdLine[macdLine.length - 2] - signalLine[signalLine.length - 2];
  const currDiff = macdLine[macdLine.length - 1] - signalLine[signalLine.length - 1];

  let crossStatus: string;
  let signalDirection: string;

  if (prevDiff <= 0 && currDiff > 0) {
    crossStatus = "🟢 Bullish";
    signalDirection = "⬆️";
  } else if (prevDiff >= 0 && currDiff < 0) {
    crossStatus = "🔴 Bearish";
    signalDirection = "⬇️";
  } else {
    crossStatus = "⚖️ Neutral";
    signalDirection = currDiff > 0 ? "⬆️" : "⬇️";
  }
  
  return { macdLine, signalLine, histogram, crossStatus, signalDirection };
};

export const getRsiMacdConfluence = (rsi: number, macdData: MacdData): string => {
    const { signalDirection } = macdData;
    if (rsi <= 30 && signalDirection === "⬆️") return "📈 Güçlü alım fırsatı";
    if (rsi >= 70 && signalDirection === "⬇️") return "📉 Güçlü satış sinyali";
    if (rsi >= 55 && signalDirection === "⬆️") return "📈 Yükseliş trendi devam";
    if (rsi <= 45 && signalDirection === "⬇️") return "📉 Düşüş trendi devam";
    if (rsi <= 30 && signalDirection === "⬇️") return "📉 Güçlü düşüş trendi";
    if (rsi >= 70 && signalDirection === "⬆️") return "📈 Aşırı alım ama momentum güçlü";
    return "⚖️ Karışık sinyaller";
};

const getRecommendationStrength = (recommendation: string): number => {
    switch (recommendation) {
        case "💰 🟢 DIP ALIMI": return 5;
        case "⬆️ 🟢 AL": return 4;
        case "⬆️ 🟢 DEVAM ET": return 3;
        case "⚠️ 🟡 İZLE": return 2;
        case "⚖️ 🟡 BEKLE": return 1;
        case "📊 Nötr bölge": return 0;
        case "⚠️ 🟡 DİKKAT": return -1;
        case "⬇️ 🔴 KAÇIN": return -2;
        case "🚨 🔴 RİSK YÜKSEK": return -3;
        case "🚨 🔴 ACİL KAÇIN": return -4;
        default: return 0;
    }
};

export const analyzeTrendAndSignal = (rsi: number, priceChange: number): { signal: string; recommendation: string; color: string; strength: number } => {
    let result: { signal: string; recommendation: string; color: string };

    if (rsi >= 75) {
        if (priceChange > 2) result = { signal: "📈 Aşırı alım güçlü momentum", recommendation: "🚨 🔴 RİSK YÜKSEK", color: 'text-red-500' };
        else result = { signal: "📊 Aşırı alım konsolidasyon", recommendation: "⚠️ 🟡 DİKKAT", color: 'text-yellow-400' };
    } else if (rsi >= 70) {
        if (priceChange > 1) result = { signal: "📈 Güçlü yükseliş", recommendation: "⬆️ 🟢 DEVAM ET", color: 'text-green-400' };
        else result = { signal: "📊 Momentum zayıflıyor", recommendation: "⚠️ 🟡 İZLE", color: 'text-yellow-400' };
    } else if (rsi >= 55) {
        if (priceChange > 0) result = { signal: "📈 Pozitif momentum", recommendation: "⬆️ 🟢 AL", color: 'text-green-400' };
        else result = { signal: "📊 Nötr bölge", recommendation: "⚖️ 🟡 BEKLE", color: 'text-gray-400' };
    } else if (rsi >= 45) {
        if (Math.abs(priceChange) < 1) result = { signal: "📊 Dengeli piyasa", recommendation: "⚖️ 🟡 BEKLE", color: 'text-gray-400' };
        else if (priceChange > 0) result = { signal: "📈 Toparlanma", recommendation: "⬆️ 🟢 AL", color: 'text-green-400' };
        else result = { signal: "📉 Zayıflık", recommendation: "⚠️ 🟡 DİKKAT", color: 'text-yellow-400' };
    } else if (rsi >= 30) { // This covers 30 <= rsi < 45
        if (priceChange < -1) result = { signal: "📉 Güçlü düşüş", recommendation: "⬇️ 🔴 KAÇIN", color: 'text-red-500' };
        else result = { signal: "📊 Düşüş zayıflıyor", recommendation: "⚠️ 🟡 İZLE", color: 'text-yellow-400' };
    } else if (rsi <= 25) {
        if (priceChange < -2) result = { signal: "📉 Aşırı satım güçlü düşüş", recommendation: "🚨 🔴 ACİL KAÇIN", color: 'text-red-600' };
        else result = { signal: "📊 Aşırı satım konsolidasyon", recommendation: "💰 🟢 DIP ALIMI", color: 'text-teal-400' };
    } else { // This covers 25 < rsi < 30
        if (priceChange < -1) result = { signal: "📉 Oversold düşüş", recommendation: "⚖️ 🟡 BEKLE", color: 'text-gray-400' };
        else result = { signal: "📊 Dip arayışı", recommendation: "💰 🟢 DIP ALIMI", color: 'text-teal-400' };
    }
    
    return { ...result, strength: getRecommendationStrength(result.recommendation) };
};

export const analyzeMultiTimeframeOI = (coin: MultiTimeframeCoinData): OIAnalysis => {
    const timeframes: Timeframe[] = ['15m', '1h', '4h', '1d'];
    const oiChanges = timeframes.map(tf => coin.timeframeData[tf]?.futures.openInterestChange).filter(oi => oi !== undefined) as number[];
    
    if (oiChanges.length < 2) {
        return { text: "Yetersiz Veri", color: "text-gray-500", strength: 0 };
    }

    const avgOIChange = oiChanges.reduce((a, b) => a + b, 0) / oiChanges.length;
    const priceChange = coin.priceChange;
    const isBullishSignal = coin.baseRecommendation.includes('🟢');
    const isBearishSignal = coin.baseRecommendation.includes('🔴');

    if (isBullishSignal && avgOIChange > 0.5) {
        return { text: "📈 Yükseliş Teyitli", color: "text-green-400", strength: 4 };
    }
    if (isBearishSignal && avgOIChange > 0.5) {
        return { text: "📉 Düşüş Teyitli", color: "text-red-400", strength: -4 };
    }
    if (priceChange > 1 && avgOIChange < -0.5) {
        return { text: "⚡️ Short Squeeze Pot.", color: "text-cyan-400", strength: 3 };
    }
    if (priceChange < -1 && avgOIChange < -0.5) {
        return { text: "⚠️ Kâr Alımı / Long Tasf.", color: "text-yellow-400", strength: -2 };
    }
    if (Math.abs(avgOIChange) < 0.25) {
        return { text: "➖ Nötr OI", color: "text-gray-400", strength: 1 };
    }

    return { text: "⚖️ Karışık OI Sinyali", color: "text-gray-500", strength: 0 };
};

export const generateGeneralComment = (coin: MultiTimeframeCoinData): string => {
    if (!coin.oiAnalysis) return "Analiz bekleniyor...";

    const isBullishSignal = coin.baseRecommendation.includes('🟢');
    const isBearishSignal = coin.baseRecommendation.includes('🔴');
    const primaryStrength = coin.timeframeData['1h']?.recommendationStrength || coin.timeframeData['4h']?.recommendationStrength || 0;
    const overallStrength = primaryStrength + coin.oiAnalysis.strength;

    // --- Most Actionable, High-Confidence Scenarios ---
    if (overallStrength > 7 && isBullishSignal && coin.confluenceCount >= 3 && coin.oiAnalysis.strength >= 4) {
        return "🚀 Tüm sinyaller pozitif. Yükseliş OI ile teyitli. Fırsatı kaçırma, LONG gir!";
    }
    if (coin.oiAnalysis.text.includes("Short Squeeze") && isBullishSignal && coin.confluenceCount >= 2) {
        return "⚡️ Short Squeeze potansiyeli çok yüksek. Ani bir yükseliş beklenebilir. LONG gir.";
    }
    if (overallStrength < -7 && isBearishSignal && coin.confluenceCount >= 3 && coin.oiAnalysis.strength <= -4) {
        return "📉 Piyasa baskısı çok net. Düşüş OI ile teyitli. Risk yönetimiyle SHORT gir.";
    }

    // --- Strong, but slightly less urgent Scenarios ---
     if (overallStrength > 5 && isBullishSignal) {
        return "📈 Güçlü Long Sinyali. Yükseliş OI ile destekleniyor. Giriş için pullback bekle.";
    }
    if (overallStrength < -5 && isBearishSignal) {
        return "📉 Güçlü Short Sinyali. Düşüş baskısı hakim. Yükselişlerde pozisyon al.";
    }

    // --- Standard, more nuanced commentary ---
    const confluencePart = `Çoklu TF'de (${coin.confluenceCount}/${['15m', '1h', '4h', '1d'].length}) ${isBullishSignal ? 'alım' : 'satış'} sinyali.`;
    const oiPart = coin.oiAnalysis.text;
    
    let potential: string;
    if (coin.oiAnalysis.strength >= 3 && isBullishSignal) {
        potential = "Pozitif görünüm.";
    } else if (coin.oiAnalysis.strength <= -2 && isBearishSignal) {
        potential = "Negatif görünüm.";
    } else {
        potential = "Yakından izlenmeli.";
    }

    let frPart = '';
    if (coin.fundingRate && Math.abs(coin.fundingRate * 100) > 0.075) {
        frPart = coin.fundingRate > 0 ? 'Yüksek FR long baskısı.' : 'Negatif FR short baskısı.';
    }

    return [confluencePart, oiPart, potential, frPart].filter(Boolean).join(' ');
};
