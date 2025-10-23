
import React, { useState, useMemo } from 'react';
import { useBinanceData } from '../hooks/useBinanceData';
import { Timeframe, ProcessedCoinData, MultiTimeframeCoinData } from '../types';
import { LoadingSpinner } from './LoadingSpinner';
import { analyzeMultiTimeframeOI, generateGeneralComment } from '../services/technicalAnalysisService';


const timeframes: Timeframe[] = ['15m', '1h', '4h', '1d'];

type OiSortKey = 'oi_15m' | 'oi_1h' | 'oi_4h' | 'oi_1d';
type MultiSortKey = keyof Pick<MultiTimeframeCoinData, 'symbol' | 'price' | 'priceChange' | 'confluenceCount' | 'fundingRate'> | Timeframe | OiSortKey | 'oiAnalysis';
type SortDirection = 'asc' | 'desc';
type MultiSortConfig = {
    key: MultiSortKey;
    direction: SortDirection;
};

const ViewModeSelector: React.FC<{
  selected: 'single' | 'multi';
  onSelect: (mode: 'single' | 'multi') => void;
}> = ({ selected, onSelect }) => {
  return (
    <div className="flex space-x-2 bg-gray-800 p-1 rounded-lg">
      <button onClick={() => onSelect('single')} className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors duration-200 ${selected === 'single' ? 'bg-cyan-500 text-white shadow-md' : 'text-gray-300 hover:bg-gray-700'}`}>
        Single Timeframe
      </button>
      <button onClick={() => onSelect('multi')} className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors duration-200 ${selected === 'multi' ? 'bg-cyan-500 text-white shadow-md' : 'text-gray-300 hover:bg-gray-700'}`}>
        Multi-Timeframe Confluence
      </button>
    </div>
  );
};


const TimeframeSelector: React.FC<{
  selected: Timeframe;
  onSelect: (tf: Timeframe) => void;
}> = ({ selected, onSelect }) => {
  return (
    <div className="flex space-x-2 bg-gray-800 p-1 rounded-lg">
      {timeframes.map((tf) => (
        <button
          key={tf}
          onClick={() => onSelect(tf)}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors duration-200 ${
            selected === tf
              ? 'bg-cyan-500 text-white shadow-md'
              : 'text-gray-300 hover:bg-gray-700'
          }`}
        >
          {tf.toUpperCase()}
        </button>
      ))}
    </div>
  );
};

const SignalFilter: React.FC<{
    categories: string[];
    selected: string;
    onSelect: (category: string) => void;
}> = ({ categories, selected, onSelect }) => {
    if (categories.length <= 1) return null;
    return (
        <div className="flex flex-wrap gap-2 mb-6">
            {categories.map(cat => (
                 <button
                    key={cat}
                    onClick={() => onSelect(cat)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-full transition-all duration-200 border-2 ${
                        selected === cat 
                        ? 'bg-cyan-400 border-cyan-400 text-gray-900' 
                        : 'bg-gray-700/50 border-gray-600 text-gray-300 hover:bg-gray-700 hover:border-gray-500'
                    }`}
                 >
                     {cat}
                 </button>
            ))}
        </div>
    )
};

const SignalTable: React.FC<{ data: ProcessedCoinData[] }> = ({ data }) => {
    return (
        <div className="bg-gray-800 rounded-lg shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-700/50">
                        <tr className="text-gray-300">
                            <th className="p-3 font-semibold">Symbol</th>
                            <th className="p-3 font-semibold text-right">Price</th>
                            <th className="p-3 font-semibold text-right">24h %</th>
                            <th className="p-3 font-semibold text-right">RSI</th>
                            <th className="p-3 font-semibold text-right">Vol %</th>
                            <th className="p-3 font-semibold">MACD</th>
                            <th className="p-3 font-semibold">Confluence</th>
                            <th className="p-3 font-semibold">Signal</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((coin) => (
                            <tr key={coin.symbol} className="border-b border-gray-700 hover:bg-gray-700/50 transition-colors">
                                <td className="p-3 font-semibold text-white">
                                    <a 
                                        href={`https://tr.tradingview.com/chart/DQNMU0Ma/?symbol=BINANCE:${coin.symbol}.P`} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 hover:text-cyan-400 transition-colors"
                                    >
                                        {coin.symbol}
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                                        </svg>
                                    </a>
                                </td>
                                <td className="p-3 text-right font-mono">${coin.price < 0.01 ? coin.price.toFixed(6) : coin.price.toFixed(3)}</td>
                                <td className={`p-3 text-right font-semibold ${coin.priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                    {coin.priceChange.toFixed(2)}%
                                </td>
                                <td className={`p-3 text-right font-bold ${coin.rsi >= 70 ? 'text-red-400' : coin.rsi <= 30 ? 'text-green-400' : 'text-gray-300'}`}>
                                    {coin.rsi.toFixed(2)}
                                </td>
                                <td className={`p-3 text-right ${coin.volumeChange >= 50 ? 'text-cyan-400' : 'text-gray-400'}`}>
                                    {coin.volumeChange >= 0 ? '+' : ''}{coin.volumeChange.toFixed(0)}%
                                </td>
                                <td className="p-3 text-xs">{coin.macd.crossStatus}</td>
                                <td className="p-3 text-xs">{coin.confluence}</td>
                                <td className={`p-3 font-bold text-xs ${coin.signalColor}`}>
                                    <span className="block">{coin.recommendation}</span>
                                    <span className="text-gray-400 font-normal">{coin.signal}</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                 {data.length === 0 && <div className="p-8 text-center text-gray-400">No coins match the selected filter.</div>}
            </div>
        </div>
    );
};

const MultiTimeframeTable: React.FC<{ 
    data: MultiTimeframeCoinData[],
    sortConfig: MultiSortConfig,
    onSort: (key: MultiSortKey) => void 
}> = ({ data, sortConfig, onSort }) => {
    
    const SortableHeader: React.FC<{
        title: string;
        align?: 'left' | 'right' | 'center';
        sortKey: MultiSortKey;
    }> = ({ title, align = 'left', sortKey }) => {
        const isSelected = sortConfig.key === sortKey;
        const directionIcon = sortConfig.direction === 'asc' ? '▲' : '▼';
        
        return (
            <th className={`p-3 font-semibold cursor-pointer select-none text-${align} hover:bg-gray-700`} onClick={() => onSort(sortKey)}>
                {title}
                {isSelected && <span className="ml-1 text-cyan-400">{directionIcon}</span>}
            </th>
        );
    };
    
    return (
        <div className="bg-gray-800 rounded-lg shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-700/50">
                        <tr className="text-gray-300">
                            <SortableHeader title="Symbol" sortKey="symbol" />
                            <SortableHeader title="Price" sortKey="price" align="right"/>
                            <SortableHeader title="24h %" sortKey="priceChange" align="right" />
                            <SortableHeader title="FR %" sortKey="fundingRate" align="right" />
                            <SortableHeader title="Confluence" sortKey="confluenceCount" align="center" />
                            {timeframes.map(tf => <SortableHeader key={tf} title={tf.toUpperCase()} sortKey={tf} align="center"/>)}
                            <SortableHeader title="OI% 15M" sortKey="oi_15m" align="right" />
                            <SortableHeader title="OI% 1H" sortKey="oi_1h" align="right" />
                            <SortableHeader title="OI% 4H" sortKey="oi_4h" align="right" />
                            <SortableHeader title="OI% 1D" sortKey="oi_1d" align="right" />
                            <SortableHeader title="OI Yorumu (AI)" sortKey="oiAnalysis" />
                            <th className="p-3 font-semibold text-left">Genel Yorum (Son Karar)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((coin) => (
                            <tr key={coin.symbol} className="border-b border-gray-700 hover:bg-gray-700/50 transition-colors">
                                <td className="p-3 font-semibold text-white">
                                    <a 
                                        href={`https://tr.tradingview.com/chart/DQNMU0Ma/?symbol=BINANCE:${coin.symbol}.P`} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 hover:text-cyan-400 transition-colors"
                                    >
                                        {coin.symbol}
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                                        </svg>
                                    </a>
                                </td>
                                <td className="p-3 text-right font-mono">${coin.price < 0.01 ? coin.price.toFixed(6) : coin.price.toFixed(3)}</td>
                                 <td className={`p-3 text-right font-semibold ${coin.priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                    {coin.priceChange.toFixed(2)}%
                                </td>
                                <td className="p-3 text-right font-mono">
                                    {coin.fundingRate !== undefined ? (
                                        <span className={coin.fundingRate >= 0 ? 'text-green-400' : 'text-red-400'}>
                                            {coin.fundingRate >= 0 ? '📈' : '📉'} {(coin.fundingRate * 100).toFixed(3)}%
                                        </span>
                                    ) : <span className="text-gray-500">-</span>}
                                </td>
                                <td className={`p-3 text-center font-bold text-cyan-400`}>
                                    {coin.confluenceCount} / {timeframes.length}
                                </td>
                                {timeframes.map(tf => (
                                    <td key={tf} className="p-3 text-center text-xs font-bold">
                                        {coin.timeframeData[tf] ? (
                                            <span className={coin.timeframeData[tf]?.signalColor}>{coin.timeframeData[tf]?.recommendation}</span>
                                        ) : (
                                            <span className="text-gray-500">-</span>
                                        )}
                                    </td>
                                ))}
                                { (['15m', '1h', '4h', '1d'] as Timeframe[]).map(tf => {
                                    const oiChange = coin.timeframeData[tf]?.futures.openInterestChange;
                                    return (
                                        <td key={`${tf}-oi`} className="p-3 text-right font-mono">
                                            {(oiChange !== undefined && isFinite(oiChange)) ? (
                                                <span className={oiChange >= 0 ? 'text-green-400' : 'text-red-400'}>
                                                    {oiChange >= 0 ? '📈' : '📉'} {oiChange.toFixed(2)}%
                                                </span>
                                            ) : <span className="text-gray-500">-</span>}
                                        </td>
                                    )
                                })}
                                 <td className="p-3 text-xs font-semibold">
                                    {coin.oiAnalysis ? (
                                        <span className={coin.oiAnalysis.color}>{coin.oiAnalysis.text}</span>
                                    ) : (
                                        <span className="text-gray-500">-</span>
                                    )}
                                </td>
                                <td className="p-3 text-xs text-gray-400 max-w-xs whitespace-normal">
                                    {coin.generalComment || '-'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {data.length === 0 && <div className="p-8 text-center text-gray-400">No coins with signals across multiple timeframes found.</div>}
            </div>
        </div>
    );
};


const Dashboard: React.FC = () => {
  const [viewMode, setViewMode] = useState<'single' | 'multi'>('multi');
  const [selectedTimeframe, setSelectedTimeframe] = useState<Timeframe>('1h');
  const [activeFilter, setActiveFilter] = useState('All');
  const { marketData, loading, lastUpdated, fetchData } = useBinanceData();
  const [multiSortConfig, setMultiSortConfig] = useState<MultiSortConfig>({ key: 'confluenceCount', direction: 'desc' });

  const handleMultiSort = (key: MultiSortKey) => {
    setMultiSortConfig(prev => {
        const isSameKey = prev.key === key;
        const newDirection = isSameKey ? (prev.direction === 'asc' ? 'desc' : 'asc') : 'desc';
        const defaultDirection = key === 'symbol' ? 'asc' : 'desc';
        return { key, direction: isSameKey ? newDirection : defaultDirection };
    });
  };

  const allCoinsInSingleTimeframe = useMemo(() => {
    return Object.values(marketData[selectedTimeframe]).sort((a: ProcessedCoinData, b: ProcessedCoinData) => b.futures.futuresVolumeUsdt - a.futures.futuresVolumeUsdt);
  }, [marketData, selectedTimeframe]);

  const filteredCoins = useMemo(() => {
    if (activeFilter === 'All') return allCoinsInSingleTimeframe;
    return allCoinsInSingleTimeframe.filter(coin => coin.recommendation === activeFilter);
  }, [allCoinsInSingleTimeframe, activeFilter]);
  
  const filterCategories = useMemo(() => {
    const recommendations = new Set(allCoinsInSingleTimeframe.map(c => c.recommendation));
    return ['All', ...Array.from(recommendations).sort()];
  }, [allCoinsInSingleTimeframe]);
  
  const multiTimeframeCoins = useMemo(() => {
    const confluenceMap: { [symbol: string]: MultiTimeframeCoinData } = {};
    const strongSignals = ["⬆️ 🟢 AL", "💰 🟢 DIP ALIMI", "⬇️ 🔴 KAÇIN", "🚨 🔴 ACİL KAÇIN"];

    timeframes.forEach(tf => {
        Object.values(marketData[tf]).forEach((coinData: ProcessedCoinData) => {
            if (strongSignals.includes(coinData.recommendation)) {
                if (!confluenceMap[coinData.symbol]) {
                    confluenceMap[coinData.symbol] = {
                        symbol: coinData.symbol,
                        price: coinData.price,
                        priceChange: coinData.priceChange,
                        confluenceCount: 0,
                        baseRecommendation: '',
                        baseSignalColor: '',
                        futuresVolumeUsdt: coinData.futures.futuresVolumeUsdt,
                        fundingRate: coinData.futures.fundingRate,
                        timeframeData: {}
                    };
                }
                confluenceMap[coinData.symbol].timeframeData[tf] = coinData;
                confluenceMap[coinData.symbol].confluenceCount++;
            }
        });
    });

    // Determine the base recommendation from the most significant timeframe (e.g., 4h or 1h)
    Object.values(confluenceMap).forEach(coin => {
        const primaryTf = coin.timeframeData['4h'] || coin.timeframeData['1h'];
        if (primaryTf) {
            coin.baseRecommendation = primaryTf.recommendation;
            coin.baseSignalColor = primaryTf.signalColor;
        } else { // Fallback if no 4h/1h signal
            const firstAvailableTf = timeframes.find(tf => coin.timeframeData[tf]);
            if (firstAvailableTf) {
                const data = coin.timeframeData[firstAvailableTf]!;
                coin.baseRecommendation = data.recommendation;
                coin.baseSignalColor = data.signalColor;
            }
        }
        
        // Add OI analysis and general comment
        coin.oiAnalysis = analyzeMultiTimeframeOI(coin);
        coin.generalComment = generateGeneralComment(coin);
    });

    return Object.values(confluenceMap).filter(c => c.confluenceCount > 0);
  }, [marketData]);

  const sortedMultiTimeframeCoins = useMemo(() => {
    const sorted = [...multiTimeframeCoins];
    const { key, direction } = multiSortConfig;

    sorted.sort((a, b) => {
        const dir = direction === 'asc' ? 1 : -1;
        
        // Handle timeframe sorting
        if (timeframes.includes(key as Timeframe)) {
            const strengthA = a.timeframeData[key as Timeframe]?.recommendationStrength || -Infinity;
            const strengthB = b.timeframeData[key as Timeframe]?.recommendationStrength || -Infinity;
            return (strengthA - strengthB) * dir;
        }

        // Handle OI sorting
        if ((key as string).startsWith('oi_')) {
            const tf = (key as string).replace('oi_', '') as Timeframe;
            const valA = a.timeframeData[tf]?.futures.openInterestChange ?? -Infinity;
            const valB = b.timeframeData[tf]?.futures.openInterestChange ?? -Infinity;
            return (valA - valB) * dir;
        }
        
        // Handle OI analysis sorting
        if (key === 'oiAnalysis') {
            const strengthA = a.oiAnalysis?.strength ?? -Infinity;
            const strengthB = b.oiAnalysis?.strength ?? -Infinity;
            return (strengthA - strengthB) * dir;
        }

        // Handle string keys
        if (key === 'symbol') {
            return a.symbol.localeCompare(b.symbol) * dir;
        }

        // Handle numeric keys
        const valA = a[key as keyof MultiTimeframeCoinData] as number;
        const valB = b[key as keyof MultiTimeframeCoinData] as number;
        
        if (valA < valB) return -1 * dir;
        if (valA > valB) return 1 * dir;
        return 0;
    });

    return sorted;
}, [multiTimeframeCoins, multiSortConfig]);

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <ViewModeSelector selected={viewMode} onSelect={setViewMode} />
        {viewMode === 'single' && <TimeframeSelector selected={selectedTimeframe} onSelect={setSelectedTimeframe} />}
        <div className="flex items-center space-x-4">
             <button
                onClick={() => fetchData()}
                disabled={loading}
                className="px-4 py-2 text-sm font-semibold text-white bg-gray-700 rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors"
            >
                {loading ? 'Refreshing...' : 'Refresh Now'}
            </button>
            <p className="text-sm text-gray-400">
                Last updated: {lastUpdated ? lastUpdated.toLocaleTimeString() : 'N/A'}
            </p>
        </div>
      </div>
      
      {loading && allCoinsInSingleTimeframe.length === 0 ? (
        <div className="flex justify-center items-center h-96">
          <LoadingSpinner />
        </div>
      ) : (
        <>
            {viewMode === 'single' && (
                <>
                    <SignalFilter categories={filterCategories} selected={activeFilter} onSelect={setActiveFilter} />
                    <SignalTable data={filteredCoins} />
                </>
            )}
            {viewMode === 'multi' && <MultiTimeframeTable data={sortedMultiTimeframeCoins} sortConfig={multiSortConfig} onSort={handleMultiSort} />}
        </>
      )}
    </div>
  );
};

export default Dashboard;
