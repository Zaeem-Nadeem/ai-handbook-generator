'use client';

import { Card } from '@/components/ui/Card';
import { Analytics } from '@/types';

interface UsageStatsProps {
  analytics: Analytics[];
}

export function UsageStats({ analytics }: UsageStatsProps) {
  const totals = analytics.reduce(
    (acc, item) => ({
      inputTokens: acc.inputTokens + item.input_tokens,
      outputTokens: acc.outputTokens + item.output_tokens,
      cost: acc.cost + parseFloat(item.estimated_cost_usd.toString()),
      requests: acc.requests + 1,
    }),
    { inputTokens: 0, outputTokens: 0, cost: 0, requests: 0 }
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <Card>
        <div className="text-sm text-gray-600">Total Input Tokens</div>
        <div className="text-2xl font-bold mt-2">{totals.inputTokens.toLocaleString()}</div>
      </Card>
      <Card>
        <div className="text-sm text-gray-600">Total Output Tokens</div>
        <div className="text-2xl font-bold mt-2">{totals.outputTokens.toLocaleString()}</div>
      </Card>
      <Card>
        <div className="text-sm text-gray-600">Total Cost</div>
        <div className="text-2xl font-bold mt-2">${totals.cost.toFixed(4)}</div>
      </Card>
      <Card>
        <div className="text-sm text-gray-600">Total Requests</div>
        <div className="text-2xl font-bold mt-2">{totals.requests}</div>
      </Card>
    </div>
  );
}
