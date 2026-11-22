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
import { useTheme } from '@/lib/theme/ThemeProvider';

interface RatingChartProps {
    history: RatingHistoryEntry[];
    height?: number;
}

export const RatingChart: React.FC<RatingChartProps> = ({ history, height = 200 }) => {
    const { t } = useTranslation();
    const { colors } = useTheme();

    if (history.length < 2) {
        return (
            <div
                className="flex items-center justify-center rounded-md bg-surface-container px-4 text-center text-body-medium text-on-surface-variant"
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

    // Single series → single hue (primary); trend is conveyed by the line itself.
    const strokeColor = colors.primary;
    const gradientId = 'ratingArea';

    return (
        <div style={{ height, width: '100%' }} className="outline-none">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
                            <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={colors['outline-variant']} strokeOpacity={0.6} />
                    <XAxis
                        dataKey="gameIndex"
                        tick={{ fontSize: 11, fill: colors['on-surface-variant'] }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={20}
                    />
                    <YAxis
                        domain={[minRating - padding, maxRating + padding]}
                        tick={{ fontSize: 11, fill: colors['on-surface-variant'] }}
                        tickLine={false}
                        axisLine={false}
                        width={40}
                    />
                    <Tooltip
                        cursor={{ stroke: colors.outline, strokeDasharray: '3 3' }}
                        contentStyle={{
                            backgroundColor: colors['inverse-surface'],
                            border: 'none',
                            borderRadius: 8,
                            fontSize: 12,
                        }}
                        itemStyle={{ color: colors['inverse-on-surface'] }}
                        labelStyle={{ color: colors['inverse-on-surface'], opacity: 0.8, marginBottom: 2 }}
                        labelFormatter={(value) => `${t('game') || 'Game'} ${value}`}
                        formatter={(value) => [value as number, t('rating') || 'Rating']}
                    />
                    <Area
                        type="monotone"
                        dataKey="rating"
                        stroke={strokeColor}
                        fill={`url(#${gradientId})`}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 5, strokeWidth: 2, stroke: colors['surface-container-highest'], fill: strokeColor }}
                        animationDuration={1000}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};
