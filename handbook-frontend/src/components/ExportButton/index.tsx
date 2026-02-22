'use client';

import { useState } from 'react';
import apiClient from '@/lib/axios';
import { Button } from '@/components/ui/Button';

interface ExportButtonProps {
  handbookId: string;
  handbookTitle?: string | null;
  disabled?: boolean;
  className?: string;
}

export function ExportButton({ handbookId, handbookTitle, disabled, className = '' }: ExportButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async (format: 'docx') => {
    if (!handbookId || loading) return;
    setLoading(true);
    try {
      const response = await apiClient.get(`/handbooks/${handbookId}/export`, {
        params: { format },
        responseType: 'blob',
      });
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(handbookTitle || 'handbook').replace(/[^a-zA-Z0-9-_.]/g, '_')}.docx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err: unknown) {
      const message = err && typeof err === 'object' && 'response' in err
        ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
        : 'Export failed';
      console.error('Export error:', err);
      alert(message || 'Failed to download handbook');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      onClick={() => handleExport('docx')}
      disabled={disabled || loading}
      className={className}
    >
      {loading ? 'Downloading...' : 'Download DOCX'}
    </Button>
  );
}
