'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/axios';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GlobalCharts } from '@/components/Admin/GlobalCharts';
import { Analytics } from '@/types';

export default function AdminPage() {
  const { user, loading } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [analytics, setAnalytics] = useState<Analytics[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      fetchStats();
    }
  }, [user]);

  const fetchStats = async () => {
    try {
      const response = await apiClient.get('/admin/stats?days=30');
      setStats(response.data);
      setAnalytics(response.data.analytics || []);
    } catch (error) {
      console.error('Failed to fetch admin stats:', error);
    } finally {
      setLoadingStats(false);
    }
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <div className="flex items-center gap-4">
            <Button variant="secondary" onClick={() => router.push('/')}>
              Home
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {loadingStats ? (
          <div className="text-center py-8">Loading statistics...</div>
        ) : stats ? (
          <>
            <Card className="mb-6">
              <h2 className="text-xl font-semibold mb-4">Global Statistics (Last 30 Days)</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <div className="text-sm text-gray-600">Total Input Tokens</div>
                  <div className="text-2xl font-bold mt-2">{stats.totals?.totalInputTokens?.toLocaleString() || 0}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Total Output Tokens</div>
                  <div className="text-2xl font-bold mt-2">{stats.totals?.totalOutputTokens?.toLocaleString() || 0}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Total Cost</div>
                  <div className="text-2xl font-bold mt-2">${stats.totals?.totalCost?.toFixed(4) || '0.0000'}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Unique Users</div>
                  <div className="text-2xl font-bold mt-2">{stats.uniqueUsers || 0}</div>
                </div>
              </div>
            </Card>

            <GlobalCharts analytics={analytics} />
          </>
        ) : (
          <Card>
            <p className="text-center text-gray-500 py-8">No statistics available</p>
          </Card>
        )}
      </main>
    </div>
  );
}
