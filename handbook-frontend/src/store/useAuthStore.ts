import { create } from 'zustand';
import { User } from '@/types';
import { supabase } from '@/lib/supabaseClient';

interface AuthState {
  user: User | null;
  loading: boolean;
  setUser: (user: User | null) => void;
  signOut: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  
  setUser: (user) => set({ user }),
  
  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null });
  },
  
  initialize: async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        set({ user: { id: user.id, email: user.email || '' } });
      }
    } catch (error) {
      console.error('Auth initialization error:', error);
    } finally {
      set({ loading: false });
    }
  },
}));
