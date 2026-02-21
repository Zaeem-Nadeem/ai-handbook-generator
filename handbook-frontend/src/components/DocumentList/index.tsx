'use client';

import { useEffect } from 'react';
import { useDocumentStore } from '@/store/useDocumentStore';
import apiClient from '@/lib/axios';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Document } from '@/types';

export function DocumentList() {
  const { documents, loading, fetchDocuments, removeDocument } = useDocumentStore();

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;

    try {
      await apiClient.delete(`/documents/${id}`);
      removeDocument(id);
    } catch (error) {
      console.error('Failed to delete document:', error);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading documents...</div>;
  }

  if (documents.length === 0) {
    return (
      <Card>
        <p className="text-gray-500 text-center py-8">No documents uploaded yet.</p>
      </Card>
    );
  }

  return (
    <Card>
      <h3 className="text-xl font-semibold mb-4">Your Documents</h3>
      <div className="space-y-3">
        {documents.map((doc: Document) => (
          <div
            key={doc.id}
            className="flex items-center justify-between p-3 border border-gray-200 rounded-lg"
          >
            <div>
              <div className="font-medium">{doc.name}</div>
              <div className="text-sm text-gray-500">
                {doc.page_count ? `${doc.page_count} pages` : 'Processing...'} •{' '}
                {(doc.size / 1024).toFixed(2)} KB
              </div>
            </div>
            <Button
              variant="danger"
              onClick={() => handleDelete(doc.id)}
              className="text-sm"
            >
              Delete
            </Button>
          </div>
        ))}
      </div>
    </Card>
  );
}
