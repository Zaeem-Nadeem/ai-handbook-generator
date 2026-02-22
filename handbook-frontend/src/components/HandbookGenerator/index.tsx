'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import { useDocumentStore } from '@/store/useDocumentStore';
import { readSSEStream } from '@/lib/streamReader';
import { supabase } from '@/lib/supabaseClient';
import { ProgressBar } from '@/components/ProgressBar';
import { ExportButton } from '@/components/ExportButton';
import { Handbook } from '@/types';

interface HandbookGeneratorProps {
  onComplete?: () => void;
}

export function HandbookGenerator({ onComplete }: HandbookGeneratorProps) {
  const { documents } = useDocumentStore();
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [generating, setGenerating] = useState(false);
  const [handbook, setHandbook] = useState<Handbook | null>(null);
  const [progress, setProgress] = useState(0);

  const handleGenerate = async () => {
    if (selectedDocs.length === 0) {
      alert('Please select at least one document');
      return;
    }

    setGenerating(true);
    setProgress(0);
    setHandbook(null);

    try {
      // Step 1: Create handbook job
      const response = await apiClient.post('/handbooks', {
        documentIds: selectedDocs,
        title: title || undefined,
      });

      const newHandbook = response.data.handbook;
      setHandbook(newHandbook);

      // Step 2: Stream progress updates
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002';

      await readSSEStream(
        `${apiUrl}/api/handbooks/${newHandbook.id}/stream`,
        {
          method: 'GET',
          getAuthToken: async () => {
            const { data: { session } } = await supabase.auth.getSession();
            return session?.access_token || null;
          },
        },
        (data) => {
          // Stream data coming - update progress and handbook state
          if (data.progress !== undefined) {
            setProgress(data.progress);
          }

          // Update handbook with streamed data
          setHandbook((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              ...(data.status && { status: data.status }),
              ...(data.content && { content: data.content }),
              ...(data.currentSection !== undefined && { current_section: data.currentSection }),
              ...(data.progress !== undefined && { progress_percent: data.progress }),
            };
          });

          // Stop generating when complete or failed
          if (data.status === 'completed' || data.status === 'failed') {
            setGenerating(false);
            if (data.status === 'completed' && onComplete) {
              onComplete();
            }
          }
        },
        (error) => {
          console.error('Stream error:', error);
          setGenerating(false);
        },
        () => {
          setGenerating(false);
        }
      );
    } catch (error: any) {
      console.error('Generation error:', error);
      alert(error.response?.data?.error || 'Failed to generate handbook');
      setGenerating(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">Generate Handbook</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Handbook Title (Optional)</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="My Handbook"
            className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#137fec]/50 focus:border-[#137fec] bg-slate-50 text-sm"
            disabled={generating}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Select Documents</label>
          <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-3 bg-slate-50">
            {documents.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-4">No documents available. Upload documents first.</p>
            ) : (
              documents.map((doc) => (
                <label key={doc.id} className="flex items-center space-x-3 cursor-pointer p-2 hover:bg-slate-200 rounded transition-colors group">
                  <input
                    type="checkbox"
                    checked={selectedDocs.includes(doc.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedDocs([...selectedDocs, doc.id]);
                      } else {
                        setSelectedDocs(selectedDocs.filter((id) => id !== doc.id));
                      }
                    }}
                    disabled={generating}
                    className="w-4 h-4 rounded border-slate-300 text-[#137fec] focus:ring-[#137fec]/50"
                  />
                  <span className="text-sm text-slate-700 font-medium group-hover:text-slate-900 transition-colors">{doc.name}</span>
                </label>
              ))
            )}
          </div>
        </div>

        {generating && (
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
            <ProgressBar progress={progress} label="Generation Progress" />
          </div>
        )}

        {handbook && handbook.status === 'completed' && handbook.content && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-3 mb-4 bg-emerald-50 text-emerald-700 px-4 py-3 rounded-lg text-sm border border-emerald-100">
              <span className="material-symbols-outlined text-emerald-500">check_circle</span>
              <span><strong>Status:</strong> Success</span>
              <span className="ml-4"><strong>Word Count:</strong> {handbook.word_count?.toLocaleString()}</span>
              <div className="ml-auto">
                <ExportButton
                  handbookId={handbook.id}
                  handbookTitle={handbook.title}
                />
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg p-6 bg-white max-h-[500px] overflow-y-auto prose prose-slate max-w-none text-sm leading-relaxed">
              <pre className="whitespace-pre-wrap font-sans text-slate-700">{handbook.content}</pre>
            </div>
          </div>
        )}

        {handbook && handbook.status === 'failed' && (
          <div className="mt-4 p-4 bg-red-50 border border-red-100 text-red-700 rounded-lg flex items-start gap-3 text-sm">
            <span className="material-symbols-outlined text-red-500 mt-0.5">error</span>
            <div>
              <p className="font-semibold mb-1">Generation failed</p>
              <p className="text-red-600">{handbook.error_message}</p>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-100 bg-white">
        <button
          onClick={handleGenerate}
          disabled={generating || selectedDocs.length === 0}
          className="w-full bg-[#137fec] text-white px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#137fec]/90 disabled:opacity-50 transition-all shadow-sm"
        >
          {generating ? (
            <>
              <span className="material-symbols-outlined animate-spin text-lg">sync</span>
              Generating Handbook...
            </>
          ) : (
            <>
              <span className="material-symbols-outlined text-lg">auto_awesome</span>
              Generate Handbook
            </>
          )}
        </button>
      </div>
    </div>
  );
}
