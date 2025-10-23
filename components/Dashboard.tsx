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
                                <td className="p-3 font-semibold text-white">{coin.symbol}</td>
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
                                <td className="p-3 font-semibold text-white">{coin.symbol}</td>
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
                        baseRecommendation: coinData.recommendation,
                        baseSignalColor: coinData.signalColor,
                        futuresVolumeUsdt: coinData.futures.futuresVolumeUsdt,
                        timeframeData: {}
                    };
                }
                confluenceMap[coinData.symbol].confluenceCount++;
                confluenceMap[coinData.symbol].timeframeData[tf] = coinData;
            }
        });
    });

    const results = Object.values(confluenceMap).filter(c => c.confluenceCount > 1);
    
    results.forEach(coin => {
      const primaryTfData = coin.timeframeData['1h'] || coin.timeframeData['4h'] || coin.timeframeData['15m'] || coin.timeframeData['1d'];
      if (primaryTfData) {
          coin.fundingRate = primaryTfData.futures.fundingRate;
      }
    });

    const resultsWithAnalysis = results.map(coin => {
      const coinWithData = { ...coin };
      coinWithData.oiAnalysis = analyzeMultiTimeframeOI(coinWithData);
      coinWithData.generalComment = generateGeneralComment(coinWithData);
      return coinWithData;
    });

    return resultsWithAnalysis.sort((a, b) => {
        const { key, direction } = multiSortConfig;
        const dir = direction === 'asc' ? 1 : -1;

        if (timeframes.includes(key as Timeframe)) {
            const tfKey = key as Timeframe;
            const aStrength = a.timeframeData[tfKey]?.recommendationStrength ?? -Infinity;
            const bStrength = b.timeframeData[tfKey]?.recommendationStrength ?? -Infinity;
            if (aStrength !== bStrength) return (aStrength - bStrength) * dir;
        } else if (key.startsWith('oi_')) {
            const tfKey = key.substring(3) as Timeframe;
            const aOI = a.timeframeData[tfKey]?.futures.openInterestChange ?? (direction === 'asc' ? Infinity : -Infinity);
            const bOI = b.timeframeData[tfKey]?.futures.openInterestChange ?? (direction === 'asc' ? Infinity : -Infinity);
            if(aOI !== bOI) return (aOI - bOI) * dir;
        } else if (key === 'oiAnalysis') {
            const aStrength = a.oiAnalysis?.strength ?? -Infinity;
            const bStrength = b.oiAnalysis?.strength ?? -Infinity;
            if (aStrength !== bStrength) return (aStrength - bStrength) * dir;
        }
        else {
             const aVal = a[key as keyof MultiTimeframeCoinData];
             const bVal = b[key as keyof MultiTimeframeCoinData];
            
             if (typeof aVal === 'string' && typeof bVal === 'string') {
                 return aVal.localeCompare(bVal) * dir;
             }
             if (typeof aVal === 'number' && typeof bVal === 'number') {
                 if (aVal !== bVal) return (aVal - bVal) * dir;
             }
        }
        
        return b.futuresVolumeUsdt - a.futuresVolumeUsdt;
    });

  }, [marketData, multiSortConfig]);


  const RefreshButton = () => (
      <button onClick={() => !loading && fetchData()} disabled={loading} className="flex items-center space-x-2 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200">
          <svg className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h5M20 20v-5h-5M4 4l1.5 1.5A9 9 0 0120.5 15M20 20l-1.5-1.5A9 9 0 003.5 9" />
          </svg>
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
      </button>
  );

  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <ViewModeSelector selected={viewMode} onSelect={(mode) => { setViewMode(mode); setMultiSortConfig({key: 'confluenceCount', direction: 'desc'})}} />
          {viewMode === 'single' && <TimeframeSelector selected={selectedTimeframe} onSelect={(tf) => { setSelectedTimeframe(tf); setActiveFilter('All');}} />}
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
              {lastUpdated && (
                  <p className="text-sm text-gray-400">
                      Last updated: {lastUpdated.toLocaleTimeString()}
                  </p>
              )}
          </div>
          <RefreshButton />
        </div>
      </div>

      {viewMode === 'single' && <SignalFilter categories={filterCategories} selected={activeFilter} onSelect={setActiveFilter} />}

      {loading && !lastUpdated ? (
        <div className="flex justify-center items-center h-96">
            <LoadingSpinner />
        </div>
      ) : viewMode === 'single' ? (
        <SignalTable data={filteredCoins} />
      ) : (
        <MultiTimeframeTable data={multiTimeframeCoins} onSort={handleMultiSort} sortConfig={multiSortConfig} />
      )}
    </div>
  );
};

export default Dashboard;