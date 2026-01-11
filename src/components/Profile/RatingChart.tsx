import React from 'react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from 'recharts';
import type { RatingHistoryEntry } from '@/hooks/usePlayerStats';
import { useTranslation } from 'react-i18next';

interface RatingChartProps {
    history: RatingHistoryEntry[];
    height?: number;
}

export const RatingChart: React.FC<RatingChartProps> = ({ history, height = 200 }) => {
    const { t } = useTranslation();

    if (history.length < 2) {
        return (
            <div
                className="flex items-center justify-center text-muted-foreground text-sm border rounded-lg bg-muted/20"
                style={{ height }}
            >
                {t('playMoreGames') || 'Play more games to see your rating chart'}
            </div>
        );
    }

    const data = history.map((entry, index) => ({
        gameIndex: index + 1,
        rating: entry.rating,
        date: new Date(entry.timestamp).toLocaleDateString(),
        result: entry.result
    }));

    const minRating = Math.min(...data.map(d => d.rating));
    const maxRating = Math.max(...data.map(d => d.rating));
    const padding = 20;

    // Determine colors based on overall trend
    const startRating = data[0].rating;
    const endRating = data[data.length - 1].rating;
    const isPositive = endRating >= startRating;
    const strokeColor = isPositive ? "#22c55e" : "#ef4444"; // green-500 : red-500
    const gradientId = `colorRating_${isPositive ? 'up' : 'down'}`;

    return (
        <div style={{ height, width: '100%' }} className="outline-none">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                    data={data}
                    margin={{
                        top: 10,
                        right: 10,
                        left: 0,
                        bottom: 0,
                    }}
                >
                    <defs>
                        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={strokeColor} stopOpacity={0.3} />
                            <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.1} />
                    <XAxis
                        dataKey="gameIndex"
                        tick={{ fontSize: 10, fill: '#888888' }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={20}
                    />
                    <YAxis
                        domain={[minRating - padding, maxRating + padding]}
                        tick={{ fontSize: 10, fill: '#888888' }}
                        tickLine={false}
                        axisLine={false}
                        width={40}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            borderColor: 'hsl(var(--border))',
                            borderRadius: '6px',
                            fontSize: '12px',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                        }}
                        itemStyle={{ color: 'hsl(var(--foreground))' }}
                        labelStyle={{ color: 'hsl(var(--muted-foreground))', marginBottom: '4px' }}
                        labelFormatter={(value) => `${t('game') || 'Game'} ${value}`}
                        formatter={(value: any) => [value, t('rating') || 'Rating']}
                    />
                    <Area
                        type="monotone"
                        dataKey="rating"
                        stroke={strokeColor}
                        fillOpacity={1}
                        fill={`url(#${gradientId})`}
                        strokeWidth={2}
                        animationDuration={1500}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};
