import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  usuarioNome: string;
  nivelMaximo: string;
  tenantId: string;
}

interface AppState {
  plantaId: number;
  nivelFiltro: string;
  highContrast: boolean;
  session: AuthSession | null;
  timerAtivo: boolean;
  timerSegundos: number;
  pilarAtivo: string;
  setPlantaId: (id: number) => void;
  setNivelFiltro: (nivel: string) => void;
  toggleHighContrast: () => void;
  setSession: (session: AuthSession | null) => void;
  toggleTimer: () => void;
  tickTimer: () => void;
  resetTimer: (pilar?: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      plantaId: 1,
      nivelFiltro: '',
      highContrast: false,
      session: null,
      timerAtivo: false,
      timerSegundos: 0,
      pilarAtivo: 'Segurança',
      setPlantaId: (plantaId) => set({ plantaId }),
      setNivelFiltro: (nivelFiltro) => set({ nivelFiltro }),
      toggleHighContrast: () => set((s) => ({ highContrast: !s.highContrast })),
      setSession: (session) => set({ session }),
      toggleTimer: () => set((s) => ({ timerAtivo: !s.timerAtivo })),
      tickTimer: () => set((s) => (s.timerAtivo ? { timerSegundos: s.timerSegundos + 1 } : s)),
      resetTimer: (pilar) =>
        set((s) => ({
          timerAtivo: false,
          timerSegundos: 0,
          pilarAtivo: pilar ?? s.pilarAtivo,
        })),
    }),
    {
      name: 'cr-digital-storage',
      partialize: (state) => ({
        plantaId: state.plantaId,
        highContrast: state.highContrast,
        session: state.session,
      }),
    }
  )
);
