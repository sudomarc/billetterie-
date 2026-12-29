import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { supabase } from '@/lib/providers';

export default function HealthScreen() {
  const [status, setStatus] = useState('Vérification du backend…');

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const result = await supabase.from('events').select('id', { count: 'exact', head: true });
      if (!mounted) return;
      setStatus(
        result.error
          ? 'Backend injoignable ou accès refusé. Vérifiez EXPO_PUBLIC_SUPABASE_URL / clé anon et la connexion.'
          : 'Backend joignable.'
      );
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Billetterie Admin — santé</Text>
      <Text style={styles.status}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', padding: 24 },
  title: { fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 8 },
  status: { fontSize: 16, color: '#334155', textAlign: 'center' },
});
