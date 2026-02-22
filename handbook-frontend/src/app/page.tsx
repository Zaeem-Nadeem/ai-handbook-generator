'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useDocumentStore } from '@/store/useDocumentStore';
import { ChatWindow } from '@/components/ChatWindow';
import { HandbookGenerator } from '@/components/HandbookGenerator';
import { useHandbookStore } from '@/store/useHandbookStore';
import { Button } from '@/components/ui/Button';
import apiClient from '@/lib/axios';
import { Document, Handbook } from '@/types';
import { ExportButton } from '@/components/ExportButton';

type Tab = 'documents' | 'chat' | 'handbooks';

export default function Home() {
  const { user, loading: authLoading, signOut } = useAuthStore();
  const { documents, loading: docsLoading, fetchDocuments, removeDocument, addDocument } = useDocumentStore();
  const { handbooks, loading: handbooksLoading, fetchHandbooks } = useHandbookStore();

  const [activeTab, setActiveTab] = useState<Tab>('documents');
  const [showGenerator, setShowGenerator] = useState(false);
  const [selectedHandbook, setSelectedHandbook] = useState<Handbook | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      fetchDocuments();
      fetchHandbooks();
    }
  }, [user, fetchDocuments, fetchHandbooks]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f7f8] dark:bg-[#101922]">
        <div>Loading...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f7f8] dark:bg-[#101922]">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-4">Enterprise AI</h1>
          <p className="text-slate-600 dark:text-slate-400 mb-8">Please sign in to continue</p>
          <Button onClick={() => (window.location.href = '/login')}>Go to Login</Button>
        </div>
      </div>
    );
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      addDocument(response.data.document as Document);
    } catch (err: any) {
      console.error('Upload failed:', err);
      alert(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;
    try {
      await apiClient.delete(`/documents/${id}`);
      removeDocument(id);
    } catch (error) {
      console.error('Failed to delete document:', error);
      alert('Failed to delete document');
    }
  };

  const documentIds = documents.map((doc) => doc.id);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f6f7f8] text-slate-900 antialiased">
      {/* Sidebar Navigation */}
      <aside className="w-64 flex-shrink-0 border-r border-slate-200 bg-white flex flex-col">
        <div className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#137fec] flex items-center justify-center text-white">
              <span className="material-symbols-outlined text-xl">auto_awesome</span>
            </div>
            <div className="flex flex-col">
              <h1 className="font-bold text-base leading-none">Enterprise AI</h1>
              <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Premium SaaS</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          <button
            onClick={() => setActiveTab('chat')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${activeTab === 'chat' ? 'bg-[#137fec]/10 text-[#137fec]' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="material-symbols-outlined">chat_bubble</span>
            <span className="text-sm font-medium">Chat</span>
          </button>

          <button
            onClick={() => setActiveTab('documents')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${activeTab === 'documents' ? 'bg-[#137fec]/10 text-[#137fec] font-semibold' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="material-symbols-outlined">description</span>
            <span className="text-sm font-medium">Documents</span>
          </button>

          <button
            onClick={() => setActiveTab('handbooks')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${activeTab === 'handbooks' ? 'bg-[#137fec]/10 text-[#137fec] font-semibold' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="material-symbols-outlined">menu_book</span>
            <span className="text-sm font-medium">Handbooks</span>
          </button>

          <button
            onClick={() => window.location.href = '/profile'}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-slate-600 hover:bg-slate-50"
          >
            <span className="material-symbols-outlined">analytics</span>
            <span className="text-sm font-medium">Analytics</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="bg-slate-50 rounded-xl p-3">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center">
                {/* Fallback avatar if no image or standard initial */}
                <span className="font-semibold text-slate-500">{user.email?.charAt(0).toUpperCase()}</span>
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-xs font-semibold truncate">{user.email?.split('@')[0]}</p>
                <button onClick={signOut} className="text-[10px] text-slate-500 hover:text-slate-700 truncate text-left">Sign Out</button>
              </div>
            </div>
            {/* Kept progress aesthetics but mock data since not implemented logic */}
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden mt-2">
              <div className="bg-[#137fec] h-full w-3/4 rounded-full"></div>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">750/1000 pages analyzed</p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-8 z-10 shrink-0">
          <div className="flex items-center gap-4 flex-1">
            <h2 className="text-lg font-bold capitalize">{activeTab}</h2>
            {activeTab === 'documents' && (
              <div className="max-w-md w-full relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xl">search</span>
                <input
                  className="w-full pl-10 pr-4 py-1.5 text-sm bg-slate-50 border-none rounded-lg focus:ring-2 focus:ring-[#137fec]/50 placeholder:text-slate-400 transition-all outline-none"
                  placeholder="Search documents..."
                  type="text"
                />
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            {activeTab === 'documents' && (
              <>
                <input
                  type="file"
                  accept=".pdf"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  onClick={handleUploadClick}
                  disabled={uploading}
                  className="bg-[#137fec] hover:bg-[#137fec]/90 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-all shadow-sm shadow-[#137fec]/20"
                >
                  {uploading ? (
                    <span className="flex items-center gap-2">
                      <span className="material-symbols-outlined animate-spin">sync</span>
                      Uploading...
                    </span>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-lg">upload_file</span>
                      Upload Document
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </header>

        {/* Tab Content */}
        <div className="flex-1 overflow-auto p-8">
          {activeTab === 'documents' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">File Name</th>
                    <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Size</th>
                    <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Page Count</th>
                    <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docsLoading ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">Loading documents...</td>
                    </tr>
                  ) : documents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-sm text-slate-500">No documents found. Upload one to get started.</td>
                    </tr>
                  ) : (
                    documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50 transition-colors cursor-pointer group">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded bg-red-50 text-red-600 flex items-center justify-center">
                              <span className="material-symbols-outlined">description</span>
                            </div>
                            <div>
                              <p className="text-sm font-semibold group-hover:text-[#137fec] transition-colors">{doc.name}</p>
                              <p className="text-xs text-slate-400">Document</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600">{(doc.size / 1024).toFixed(2)} KB</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{doc.page_count ? `${doc.page_count} Pages` : '-'}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium
                            ${doc.page_count ? 'bg-emerald-100 text-emerald-700' : 'bg-[#137fec]/10 text-[#137fec]'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${doc.page_count ? 'bg-emerald-500' : 'bg-[#137fec]'}`}></span>
                            {doc.page_count ? 'Completed' : 'Processing...'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDelete(doc.id); }}
                            className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg transition-colors flex items-center justify-end ml-auto"
                            title="Delete Document"
                          >
                            <span className="material-symbols-outlined">delete</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {/* Pagination */}
              {!docsLoading && documents.length > 0 && (
                <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
                  <p className="text-xs text-slate-500 font-medium">Showing documents</p>
                  <div className="flex items-center gap-1">
                    <button className="p-1 text-slate-400 hover:text-slate-900 transition-colors">
                      <span className="material-symbols-outlined">chevron_left</span>
                    </button>
                    <button className="w-8 h-8 flex items-center justify-center text-xs font-bold rounded-lg bg-[#137fec] text-white shadow-sm">1</button>
                    <button className="p-1 text-slate-400 hover:text-slate-900 transition-colors">
                      <span className="material-symbols-outlined">chevron_right</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="h-full">
              <ChatWindow documentIds={documentIds} />
            </div>
          )}

          {activeTab === 'handbooks' && (
            <div className="h-full space-y-6">
              {selectedHandbook ? (
                <div className="h-full flex flex-col space-y-6">
                  <button
                    onClick={() => setSelectedHandbook(null)}
                    className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 transition-colors w-fit"
                  >
                    <span className="material-symbols-outlined text-lg">arrow_back</span>
                    Back to List
                  </button>
                  <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
                    <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-700">{selectedHandbook.title || 'Untitled Handbook'}</h3>
                      <div className="flex items-center gap-2">
                        <ExportButton handbookId={selectedHandbook.id} handbookTitle={selectedHandbook.title || 'Handbook'} />
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 prose prose-slate max-w-none">
                      <pre className="whitespace-pre-wrap font-sans text-slate-700 leading-relaxed text-sm">
                        {selectedHandbook.content || 'No content generated yet.'}
                      </pre>
                    </div>
                  </div>
                </div>
              ) : !showGenerator && handbooks.length > 0 ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-800">Your Handbooks</h3>
                    <button
                      onClick={() => setShowGenerator(true)}
                      className="bg-[#137fec] hover:bg-[#137fec]/90 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-all shadow-sm"
                    >
                      <span className="material-symbols-outlined text-lg">add</span>
                      New Handbook
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {handbooks.map((hb) => (
                      <div
                        key={hb.id}
                        onClick={() => setSelectedHandbook(hb)}
                        className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 hover:shadow-md transition-shadow cursor-pointer group"
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="w-10 h-10 rounded-lg bg-[#137fec]/10 text-[#137fec] flex items-center justify-center transition-colors group-hover:bg-[#137fec] group-hover:text-white">
                            <span className="material-symbols-outlined">menu_book</span>
                          </div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${hb.status === 'completed' ? 'bg-emerald-100 text-emerald-700' :
                            hb.status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                            {hb.status}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-800 mb-2 group-hover:text-[#137fec] transition-colors">{hb.title || 'Untitled Handbook'}</h4>
                        <p className="text-xs text-slate-500 mb-4 line-clamp-2">
                          {hb.content ? hb.content.substring(0, 100) + '...' : 'Generating content...'}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                          <span>{new Date(hb.created_at).toLocaleDateString()}</span>
                          {hb.word_count && <span>{hb.word_count} words</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col">
                  {handbooks.length > 0 && (
                    <button
                      onClick={() => setShowGenerator(false)}
                      className="mb-4 flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 transition-colors w-fit"
                    >
                      <span className="material-symbols-outlined text-lg">arrow_back</span>
                      Back to Handbooks
                    </button>
                  )}
                  <HandbookGenerator onComplete={() => { setShowGenerator(false); fetchHandbooks(); }} />
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
