'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/axios';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { UsageStats } from '@/components/Profile/UsageStats';
import { TokenCharts } from '@/components/Profile/TokenCharts';
import { Analytics } from '@/types';

export default function ProfilePage() {
  const { user, loading, signOut } = useAuthStore();
  const router = useRouter();
  const [analytics, setAnalytics] = useState<Analytics[]>([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      fetchAnalytics();
    }
  }, [user]);

  const fetchAnalytics = async () => {
    try {
      const response = await apiClient.get('/analytics/me');
      setAnalytics(response.data.analytics || []);
      setLoadingAnalytics(false);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
      setLoadingAnalytics(false);
    }
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Profile & Analytics</h1>
          <div className="flex items-center gap-4">
            <Button variant="secondary" onClick={() => router.push('/')}>
              Home
            </Button>
            <Button variant="secondary" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <Card className="mb-6">
          <h2 className="text-xl font-semibold mb-2">User Information</h2>
          <p className="text-gray-600">Email: {user.email}</p>
          <p className="text-gray-600">User ID: {user.id}</p>
        </Card>

        {loadingAnalytics ? (
          <div className="text-center py-8">Loading analytics...</div>
        ) : (
          <>
            <UsageStats analytics={analytics} />
            <div className="mt-6">
              <TokenCharts analytics={analytics} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
