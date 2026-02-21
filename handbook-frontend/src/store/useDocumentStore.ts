import { create } from 'zustand';
import { Document } from '@/types';
import apiClient from '@/lib/axios';

interface DocumentState {
  documents: Document[];
  loading: boolean;
  error: string | null;
  fetchDocuments: () => Promise<void>;
  addDocument: (document: Document) => void;
  removeDocument: (id: string) => void;
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  documents: [],
  loading: false,
  error: null,
  
  fetchDocuments: async () => {
    set({ loading: true, error: null });
    try {
      const response = await apiClient.get('/documents');
      set({ documents: response.data.documents || [] });
    } catch (error: any) {
      set({ error: error.message || 'Failed to fetch documents' });
    } finally {
      set({ loading: false });
    }
  },
  
  addDocument: (document) => {
    set((state) => ({
      documents: [document, ...state.documents],
    }));
  },
  
  removeDocument: (id) => {
    set((state) => ({
      documents: state.documents.filter((doc) => doc.id !== id),
    }));
  },
}));
