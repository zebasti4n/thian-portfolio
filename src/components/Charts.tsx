'use client'

import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { KPIValue } from '@/types/mcp/enhanced-types';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

interface KPIChartProps {
  kpiId: string;
  kpiName: string;
  values: KPIValue[];
  displayFormat?: string;
  targetValue?: number;
  thresholdGood?: number;
  thresholdWarning?: number;
  chartType?: 'line' | 'bar' | 'area';
  height?: number;
}

interface KPIMetricsCardsProps {
  kpis: Array<{
    id: string;
    name: string;
    values: KPIValue[];
    displayFormat?: string;
    targetValue?: number;
    thresholdGood?: number;
    thresholdWarning?: number;
  }>;
}

const FALLBACK_BRAND_COLORS = {
  primary: '#4B938C',
  secondary: '#2B4255',
  tertiary: '#85D3C4',
  muted: '#6D6D6D',
  border: '#D7E3DF',
}

function readBrandColor(variable: string, fallback: string) {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  return value || fallback
}

function toRgba(color: string, alpha: number) {
  if (/^#([0-9a-f]{6})$/i.test(color)) {
    const hex = color.slice(1)
    const red = parseInt(hex.slice(0, 2), 16)
    const green = parseInt(hex.slice(2, 4), 16)
    const blue = parseInt(hex.slice(4, 6), 16)
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`
  }

  return color
}

function getBrandPalette() {
  return {
    primary: readBrandColor('--brand-primary', FALLBACK_BRAND_COLORS.primary),
    secondary: readBrandColor('--brand-secondary', FALLBACK_BRAND_COLORS.secondary),
    tertiary: readBrandColor('--brand-tertiary', FALLBACK_BRAND_COLORS.tertiary),
    muted: readBrandColor('--muted-foreground', FALLBACK_BRAND_COLORS.muted),
    border: readBrandColor('--border', FALLBACK_BRAND_COLORS.border),
  }
}

const formatValue = (value: number, format?: string): string => {
  if (value === null || value === undefined) return 'N/A';
  
  switch (format) {
    case 'currency':
      return new Intl.NumberFormat('en-US', { 
        style: 'currency', 
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(value);
    case 'percentage':
      return `${value.toFixed(1)}%`;
    case 'number':
      return value.toLocaleString();
    default:
      return value.toLocaleString();
  }
};

const calculateTrend = (values: KPIValue[]): { direction: 'up' | 'down' | 'stable'; percentage: number } => {
  if (values.length < 2) return { direction: 'stable', percentage: 0 };
  
  const recent = values.slice(-7); // Last 7 values
  const older = values.slice(-14, -7); // Previous 7 values
  
  if (recent.length === 0 || older.length === 0) return { direction: 'stable', percentage: 0 };
  
  const recentAvg = recent.reduce((sum, v) => sum + v.value, 0) / recent.length;
  const olderAvg = older.reduce((sum, v) => sum + v.value, 0) / older.length;
  
  const changePercentage = olderAvg !== 0 ? ((recentAvg - olderAvg) / olderAvg) * 100 : 0;
  
  if (Math.abs(changePercentage) < 1) return { direction: 'stable', percentage: 0 };
  return { 
    direction: changePercentage > 0 ? 'up' : 'down', 
    percentage: Math.abs(changePercentage) 
  };
};

const getStatusColor = (value: number, thresholdGood?: number, thresholdWarning?: number): string => {
  if (thresholdGood && value >= thresholdGood) return 'text-green-600';
  if (thresholdWarning && value >= thresholdWarning) return 'text-yellow-600';
  return 'text-red-600';
};

export const KPIChart: React.FC<KPIChartProps> = ({
  kpiId,
  kpiName,
  values,
  displayFormat,
  targetValue,
  thresholdGood,
  thresholdWarning,
  chartType = 'line',
  height = 300
}) => {
  const brand = getBrandPalette()

  if (!values || values.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{kpiName}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            No data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Sort values by date
  const sortedValues = [...values].sort((a, b) => 
    new Date(a.dateRecorded).getTime() - new Date(b.dateRecorded).getTime()
  );

  const labels = sortedValues.map(v => {
    const date = new Date(v.dateRecorded);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });

  const data = sortedValues.map(v => v.value);
  const latestValue = sortedValues[sortedValues.length - 1]?.value || 0;
  const trend = calculateTrend(sortedValues);

  const chartData = {
    labels,
    datasets: [
      {
        label: kpiName,
        data,
        borderColor: brand.primary,
        backgroundColor: chartType === 'area' ? toRgba(brand.primary, 0.12) : toRgba(brand.primary, 0.82),
        fill: chartType === 'area',
        tension: 0.4,
      },
      ...(targetValue ? [{
        label: 'Target',
        data: Array(data.length).fill(targetValue),
        borderColor: brand.secondary,
        backgroundColor: toRgba(brand.secondary, 0.1),
        borderDash: [5, 5],
        fill: false,
        tension: 0,
      }] : []),
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          color: brand.secondary,
        },
      },
      tooltip: {
        backgroundColor: '#ffffff',
        titleColor: brand.secondary,
        bodyColor: brand.secondary,
        borderColor: brand.border,
        borderWidth: 1,
        callbacks: {
          label: (context: any) => {
            const value = context.parsed.y;
            return `${context.dataset.label}: ${formatValue(value, displayFormat)}`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: brand.border,
        },
        ticks: {
          color: brand.muted,
          callback: (value: any) => formatValue(value, displayFormat),
        },
      },
      x: {
        grid: {
          color: brand.border,
        },
        ticks: {
          color: brand.muted,
        },
      },
    },
  };

  const ChartComponent = chartType === 'bar' ? Bar : Line;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">{kpiName}</CardTitle>
            <CardDescription>
              Latest: <span className={getStatusColor(latestValue, thresholdGood, thresholdWarning)}>
                {formatValue(latestValue, displayFormat)}
              </span>
            </CardDescription>
          </div>
          <div className="flex items-center space-x-2">
            {trend.direction === 'up' && (
              <Badge className="bg-green-100 text-green-800">
                <TrendingUp className="h-3 w-3 mr-1" />
                +{trend.percentage.toFixed(1)}%
              </Badge>
            )}
            {trend.direction === 'down' && (
              <Badge className="bg-red-100 text-red-800">
                <TrendingDown className="h-3 w-3 mr-1" />
                -{trend.percentage.toFixed(1)}%
              </Badge>
            )}
            {trend.direction === 'stable' && (
              <Badge className="bg-gray-100 text-gray-800">
                <Minus className="h-3 w-3 mr-1" />
                Stable
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div style={{ height: `${height}px` }}>
          <ChartComponent data={chartData} options={options} />
        </div>
      </CardContent>
    </Card>
  );
};

export const KPIMetricsCards: React.FC<KPIMetricsCardsProps> = ({ kpis }) => {
  const brand = getBrandPalette()

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {kpis.map((kpi) => {
        const latestValue = kpi.values.length > 0 
          ? kpi.values[kpi.values.length - 1].value 
          : 0;
        const trend = calculateTrend(kpi.values);
        const statusColor = getStatusColor(latestValue, kpi.thresholdGood, kpi.thresholdWarning);

        return (
          <Card key={kpi.id} className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {kpi.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className={`text-2xl font-bold ${statusColor}`}>
                    {formatValue(latestValue, kpi.displayFormat)}
                  </div>
                  {kpi.targetValue && (
                    <div className="mt-1 text-xs text-muted-foreground">
                      Target: {formatValue(kpi.targetValue, kpi.displayFormat)}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end">
                  {trend.direction === 'up' && (
                    <div className="flex items-center text-green-600">
                      <TrendingUp className="h-4 w-4 mr-1" />
                      <span className="text-sm font-medium">+{trend.percentage.toFixed(1)}%</span>
                    </div>
                  )}
                  {trend.direction === 'down' && (
                    <div className="flex items-center text-red-600">
                      <TrendingDown className="h-4 w-4 mr-1" />
                      <span className="text-sm font-medium">-{trend.percentage.toFixed(1)}%</span>
                    </div>
                  )}
                  {trend.direction === 'stable' && (
                    <div className="flex items-center text-foreground">
                      <Minus className="h-4 w-4 mr-1" />
                      <span className="text-sm font-medium">Stable</span>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Mini chart */}
              <div className="mt-4">
                <div className="h-16">
                  <Line
                    data={{
                      labels: kpi.values.map(() => ''),
                      datasets: [{
                        data: kpi.values.map(v => v.value),
                        borderColor: trend.direction === 'up' ? 'rgb(34, 197, 94)' : 
                                   trend.direction === 'down' ? 'rgb(239, 68, 68)' : brand.secondary,
                        backgroundColor: 'transparent',
                        borderWidth: 2,
                        fill: false,
                        tension: 0.4,
                        pointRadius: 0,
                      }]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                        tooltip: { enabled: false },
                      },
                      scales: {
                        x: { display: false },
                        y: { display: false },
                      },
                      elements: {
                        point: { radius: 0 },
                      },
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export const DashboardOverviewCharts: React.FC<{ 
  salesData: any; 
  supportData: any; 
  marketingData?: any; 
}> = ({ salesData, supportData, marketingData }) => {
  const brand = getBrandPalette()

  const salesChartData = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    datasets: [{
      label: 'Revenue',
      data: [45000, 52000, 48000, 61000, 55000, 67000],
      borderColor: brand.primary,
      backgroundColor: toRgba(brand.primary, 0.12),
      fill: true,
      tension: 0.4,
    }]
  };

  const supportChartData = {
    labels: ['Open', 'In Progress', 'Resolved', 'Closed'],
    datasets: [{
      data: [
        supportData?.openTickets || 12,
        supportData?.inProgressTickets || 8,
        supportData?.resolvedTickets || 45,
        supportData?.closedTickets || 23
      ],
      backgroundColor: [
        'rgba(239, 68, 68, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(34, 197, 94, 0.8)',
        'rgba(107, 114, 128, 0.8)',
      ],
      borderWidth: 0,
    }]
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
      <Card>
        <CardHeader>
          <CardTitle>Sales Trend</CardTitle>
          <CardDescription>Monthly revenue over time</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <Line
              data={salesChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    ticks: {
                      callback: (value: any) => formatValue(value, 'currency'),
                    },
                  },
                },
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Support Tickets</CardTitle>
          <CardDescription>Ticket distribution by status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <Doughnut
              data={supportChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                  },
                },
              }}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
