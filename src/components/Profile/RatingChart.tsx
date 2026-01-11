import React from 'react';
import type { RatingHistoryEntry } from '@/hooks/usePlayerStats';

interface RatingChartProps {
    history: RatingHistoryEntry[];
    height?: number;
}

export const RatingChart: React.FC<RatingChartProps> = ({ history, height = 120 }) => {
    if (history.length < 2) {
        return (
            <div 
                className="flex items-center justify-center text-muted-foreground text-sm"
                style={{ height }}
            >
                Play more games to see your rating chart
            </div>
        );
    }

    const padding = { top: 20, right: 10, bottom: 25, left: 40 };
    const chartHeight = height - padding.top - padding.bottom;

    // Calculate min and max for scaling
    const ratings = history.map(h => h.rating);
    const minRating = Math.min(...ratings);
    const maxRating = Math.max(...ratings);
    const ratingRange = maxRating - minRating || 100; // Avoid division by zero
    
    // Add some padding to the range
    const paddedMin = Math.floor((minRating - ratingRange * 0.1) / 50) * 50;
    const paddedMax = Math.ceil((maxRating + ratingRange * 0.1) / 50) * 50;
    const paddedRange = paddedMax - paddedMin || 100;

    // Generate path for the line
    const getY = (rating: number) => {
        return chartHeight - ((rating - paddedMin) / paddedRange) * chartHeight + padding.top;
    };

    const getX = (index: number) => {
        return padding.left + (index / (history.length - 1)) * (100 - padding.left - padding.right);
    };

    // Create SVG path
    const pathD = history.map((entry, index) => {
        const x = getX(index);
        const y = getY(entry.rating);
        return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');

    // Create gradient fill path (area under the curve)
    const areaPath = `${pathD} L ${getX(history.length - 1)} ${height - padding.bottom} L ${getX(0)} ${height - padding.bottom} Z`;

    // Y-axis labels
    const yLabels = [paddedMin, Math.round((paddedMin + paddedMax) / 2), paddedMax];

    // Get color based on trend
    const lastRating = history[history.length - 1].rating;
    const firstRating = history[0].rating;
    const trend = lastRating >= firstRating ? 'up' : 'down';
    const lineColor = trend === 'up' ? '#22c55e' : '#ef4444'; // green-500 : red-500
    const gradientId = `ratingGradient-${trend}`;

    return (
        <div className="w-full" style={{ height }}>
            <svg 
                viewBox={`0 0 100 ${height}`} 
                preserveAspectRatio="none"
                className="w-full h-full"
            >
                {/* Gradient definition */}
                <defs>
                    <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor={lineColor} stopOpacity="0.3" />
                        <stop offset="100%" stopColor={lineColor} stopOpacity="0.05" />
                    </linearGradient>
                </defs>

                {/* Grid lines */}
                {yLabels.map((label, i) => (
                    <line
                        key={i}
                        x1={padding.left}
                        y1={getY(label)}
                        x2={100 - padding.right}
                        y2={getY(label)}
                        stroke="currentColor"
                        strokeOpacity="0.1"
                        strokeDasharray="2 2"
                    />
                ))}

                {/* Y-axis labels */}
                {yLabels.map((label, i) => (
                    <text
                        key={i}
                        x={padding.left - 5}
                        y={getY(label)}
                        textAnchor="end"
                        dominantBaseline="middle"
                        className="fill-muted-foreground"
                        style={{ fontSize: '8px' }}
                    >
                        {label}
                    </text>
                ))}

                {/* Area fill */}
                <path
                    d={areaPath}
                    fill={`url(#${gradientId})`}
                />

                {/* Line */}
                <path
                    d={pathD}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />

                {/* Data points */}
                {history.map((entry, index) => {
                    const pointColor = entry.result === 'win' ? '#22c55e' : 
                                       entry.result === 'loss' ? '#ef4444' : '#eab308';
                    return (
                        <circle
                            key={index}
                            cx={getX(index)}
                            cy={getY(entry.rating)}
                            r="2"
                            fill={pointColor}
                            stroke="white"
                            strokeWidth="0.5"
                        />
                    );
                })}

                {/* X-axis label */}
                <text
                    x={50}
                    y={height - 5}
                    textAnchor="middle"
                    className="fill-muted-foreground"
                    style={{ fontSize: '7px' }}
                >
                    {history.length} games
                </text>
            </svg>
        </div>
    );
};
