'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import { useDocumentStore } from '@/store/useDocumentStore';
import { readSSEStream } from '@/lib/streamReader';
import { supabase } from '@/lib/supabaseClient';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { Handbook } from '@/types';

export function HandbookGenerator() {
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
    <Card>
      <h3 className="text-xl font-semibold mb-4">Generate Handbook</h3>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">Handbook Title (Optional)</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="My Handbook"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={generating}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Select Documents</label>
          <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-2">
            {documents.length === 0 ? (
              <p className="text-gray-500 text-sm">No documents available. Upload documents first.</p>
            ) : (
              documents.map((doc) => (
                <label key={doc.id} className="flex items-center space-x-2 cursor-pointer">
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
                    className="rounded"
                  />
                  <span className="text-sm">{doc.name}</span>
                </label>
              ))
            )}
          </div>
        </div>

        {generating && (
          <ProgressBar progress={progress} label="Generation Progress" />
        )}

        {handbook && handbook.status === 'completed' && handbook.content && (
          <div className="mt-4">
            <div className="mb-2">
              <strong>Word Count:</strong> {handbook.word_count?.toLocaleString()}
            </div>
            <div className="border border-gray-200 rounded-lg p-4 max-h-96 overflow-y-auto">
              <pre className="whitespace-pre-wrap text-sm">{handbook.content}</pre>
            </div>
          </div>
        )}

        {handbook && handbook.status === 'failed' && (
          <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
            Error: {handbook.error_message || 'Generation failed'}
          </div>
        )}

        <Button
          onClick={handleGenerate}
          disabled={generating || selectedDocs.length === 0}
          className="w-full"
        >
          {generating ? 'Generating...' : 'Generate Handbook'}
        </Button>
      </div>
    </Card>
  );
}
