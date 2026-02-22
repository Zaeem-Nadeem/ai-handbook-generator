import { create } from 'zustand';
import apiClient from '@/lib/axios';
import { Handbook } from '@/types';

interface HandbookState {
    handbooks: Handbook[];
    loading: boolean;
    error: string | null;
    fetchHandbooks: () => Promise<void>;
    addHandbook: (handbook: Handbook) => void;
    removeHandbook: (id: string) => void;
}

export const useHandbookStore = create<HandbookState>((set) => ({
    handbooks: [],
    loading: false,
    error: null,
    fetchHandbooks: async () => {
        set({ loading: true, error: null });
        try {
            const response = await apiClient.get('/handbooks');
            set({ handbooks: response.data.handbooks || [], loading: false });
        } catch (err: any) {
            set({ error: err.response?.data?.error || 'Failed to fetch handbooks', loading: false });
        }
    },
    addHandbook: (handbook) => {
        set((state) => ({ handbooks: [handbook, ...state.handbooks] }));
    },
    removeHandbook: (id) => {
        set((state) => ({ handbooks: state.handbooks.filter((h) => h.id !== id) }));
    },
}));
