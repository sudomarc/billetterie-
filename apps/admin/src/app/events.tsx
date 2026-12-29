import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { supabase } from '@/lib/providers';
import { EVENT_STATUS_LABELS_FR } from '@billetterie/shared';
import type { Event } from '@billetterie/shared';

export default function EventsListScreen() {
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase.from('events').select('*').order('created_at', { ascending: false });
    if (fetchError) setError(fetchError.message);
    else setEvents((data ?? []) as Event[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Événements</Text>
        <Pressable style={styles.button} onPress={() => router.push('/events/create')}>
          <Text style={styles.buttonText}>Nouveau</Text>
        </Pressable>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={() => { void load(); }}
        ListEmptyComponent={<Text style={styles.muted}>Aucun événement.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => router.push(`/events/${item.id}`)}>
            <Text style={styles.cardTitle}>{item.name}</Text>
            <Text style={styles.cardMeta}>{EVENT_STATUS_LABELS_FR[item.status] ?? item.status} — {new Date(item.start_at).toLocaleString('fr-FR')}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#1e293b' },
  button: { backgroundColor: '#1e40af', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  buttonText: { color: 'white', fontWeight: '600' },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1e293b' },
  cardMeta: { fontSize: 13, color: '#64748b', marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#dc2626', marginBottom: 8 },
  muted: { color: '#64748b', textAlign: 'center', marginTop: 24 },
});
