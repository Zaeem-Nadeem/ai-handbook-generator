'use client';

import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Card } from '@/components/ui/Card';
import { Analytics } from '@/types';

interface GlobalChartsProps {
  analytics: Analytics[];
}

export function GlobalCharts({ analytics }: GlobalChartsProps) {
  // Group by week
  const weeklyData = analytics.reduce((acc, item) => {
    const date = new Date(item.created_at);
    const week = `${date.getFullYear()}-W${Math.ceil(date.getDate() / 7)}`;
    
    if (!acc[week]) {
      acc[week] = { week, inputTokens: 0, outputTokens: 0, cost: 0, users: new Set() };
    }
    
    acc[week].inputTokens += item.input_tokens;
    acc[week].outputTokens += item.output_tokens;
    acc[week].cost += parseFloat(item.estimated_cost_usd.toString());
    acc[week].users.add(item.user_id);
    
    return acc;
  }, {} as Record<string, { week: string; inputTokens: number; outputTokens: number; cost: number; users: Set<string> }>);

  const chartData = Object.values(weeklyData).map(item => ({
    ...item,
    uniqueUsers: item.users.size,
  })).slice(-8); // Last 8 weeks

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <h4 className="text-lg font-semibold mb-4">Global Token Usage</h4>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="week" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="inputTokens" stroke="#8884d8" name="Input Tokens" />
            <Line type="monotone" dataKey="outputTokens" stroke="#82ca9d" name="Output Tokens" />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card>
        <h4 className="text-lg font-semibold mb-4">Global Cost & Users</h4>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="week" />
            <YAxis yAxisId="left" />
            <YAxis yAxisId="right" orientation="right" />
            <Tooltip />
            <Legend />
            <Bar yAxisId="left" dataKey="cost" fill="#8884d8" name="Cost (USD)" />
            <Bar yAxisId="right" dataKey="uniqueUsers" fill="#82ca9d" name="Active Users" />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
