import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '@/lib/providers';

export default function DashboardScreen() {
  const router = useRouter();
  const [counts, setCounts] = useState({ events: 0, orders: 0, tickets: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const [eventsRes, ordersRes, ticketsRes] = await Promise.all([
        supabase.from('events').select('id', { count: 'exact', head: true }),
        supabase.from('orders').select('id', { count: 'exact', head: true }),
        supabase.from('tickets').select('id', { count: 'exact', head: true }),
      ]);
      if (mounted) {
        if ([eventsRes.error, ordersRes.error, ticketsRes.error].some((e) => e !== null)) {
          setError('Impossible de charger les compteurs. Connectez-vous avec un compte autorisé.');
        }
        setCounts({
          events: eventsRes.count ?? 0,
          orders: ordersRes.count ?? 0,
          tickets: ticketsRes.count ?? 0,
        });
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Tableau de bord</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.grid}>
        <View style={styles.card}><Text style={styles.cardValue}>{counts.events}</Text><Text style={styles.cardLabel}>Événements</Text></View>
        <View style={styles.card}><Text style={styles.cardValue}>{counts.orders}</Text><Text style={styles.cardLabel}>Commandes</Text></View>
        <View style={styles.card}><Text style={styles.cardValue}>{counts.tickets}</Text><Text style={styles.cardLabel}>Billets</Text></View>
      </View>
      <Pressable style={styles.button} onPress={() => router.push('/events')}>
        <Text style={styles.buttonText}>Gérer les événements</Text>
      </Pressable>
      <Pressable style={styles.button} onPress={() => router.push('/scanner')}>
        <Text style={styles.buttonText}>Scanner des billets</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#1e293b', marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  card: { flex: 1, minWidth: 100, backgroundColor: 'white', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  cardValue: { fontSize: 28, fontWeight: '700', color: '#1e40af' },
  cardLabel: { fontSize: 13, color: '#64748b', marginTop: 4 },
  button: { backgroundColor: '#1e40af', borderRadius: 8, paddingVertical: 14, alignItems: 'center', marginBottom: 8 },
  buttonText: { color: 'white', fontWeight: '600' },
  error: { color: '#dc2626', marginBottom: 12, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
