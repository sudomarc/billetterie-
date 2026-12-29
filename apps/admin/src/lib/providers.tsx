import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import type { ReactNode } from 'react';

// Sans variables d'environnement, createClient('') lève à l'import et
// l'application affiche un écran blanc. Valeurs factices : les écrans
// afficheront leurs états d'erreur au lieu de crasher.
const rawUrl = process.env['EXPO_PUBLIC_SUPABASE_URL'];
const supabaseUrl = rawUrl !== undefined && rawUrl !== '' ? rawUrl : 'http://localhost:54321';
const rawKey = process.env['EXPO_PUBLIC_SUPABASE_ANON_KEY'];
const supabaseAnonKey = rawKey !== undefined && rawKey !== '' ? rawKey : 'anon-key-manquante';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export function Providers({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
