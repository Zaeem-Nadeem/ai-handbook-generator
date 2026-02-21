'use client';

import { useAuthStore } from '@/store/useAuthStore';
import { UploadPanel } from '@/components/UploadPanel';
import { DocumentList } from '@/components/DocumentList';
import { ChatWindow } from '@/components/ChatWindow';
import { HandbookGenerator } from '@/components/HandbookGenerator';
import { useDocumentStore } from '@/store/useDocumentStore';
import { Button } from '@/components/ui/Button';

export default function Home() {
  const { user, loading, signOut } = useAuthStore();
  const { documents } = useDocumentStore();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-4">AI-Powered Handbook Generator</h1>
          <p className="text-gray-600 mb-8">Please sign in to continue</p>
          <Button onClick={() => (window.location.href = '/login')}>Go to Login</Button>
        </div>
      </div>
    );
  }

  const documentIds = documents.map((doc) => doc.id);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Handbook Generator</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user.email}</span>
            <Button variant="secondary" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <UploadPanel />
          <DocumentList />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChatWindow documentIds={documentIds} />
          <HandbookGenerator />
        </div>
      </main>
    </div>
  );
}
