import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UserState {
  token: string
  openid: string
  phone: string | null
  setToken: (token: string, openid: string) => void
  setPhone: (phone: string | null) => void
  logout: () => void
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      token: '',
      openid: '',
      phone: null,
      setToken: (token, openid) => set({ token, openid }),
      setPhone: (phone) => set({ phone }),
      logout: () => set({ token: '', openid: '', phone: null }),
    }),
    {
      name: 'user-storage',
      partialize: (state) => ({
        token: state.token,
        openid: state.openid,
        phone: state.phone,
      }),
    },
  ),
)
