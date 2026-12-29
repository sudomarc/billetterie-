import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '@/lib/providers';
import { EVENT_STATUS_LABELS_FR } from '@billetterie/shared';
import type { Event } from '@billetterie/shared';

const PUBLIC_STATUSES = ['published', 'sales_open', 'ongoing'];

export default function HomeScreen() {
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data, error: fetchError } = await supabase
      .from('events')
      .select('*')
      .eq('is_public', true)
      .in('status', PUBLIC_STATUSES)
      .gte('end_at', new Date().toISOString())
      .order('start_at', { ascending: true });

    if (fetchError) {
      setError(fetchError.message);
      setEvents([]);
    } else {
      setEvents((data ?? []) as Event[]);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      await load();
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const filtered = events.filter((event) =>
    event.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  if (loading) {
    return (
      <View style={styles.center} accessibilityLabel="Chargement des événements">
        <ActivityIndicator size="large" color="#1e40af" />
        <Text style={styles.muted}>Chargement des événements…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Impossible de charger les événements.</Text>
        <Text style={styles.muted}>{error}</Text>
        <Pressable style={styles.button} onPress={() => void onRefresh()} accessibilityRole="button">
          <Text style={styles.buttonText}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* eslint-disable-next-line @typescript-eslint/no-var-requires */}
      <Image source={require('../../assets/logo.png') as number} style={styles.logo} resizeMode="contain" />
      <Text style={styles.title}>Événements</Text>
      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Rechercher un événement"
        accessibilityLabel="Rechercher un événement"
      />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void onRefresh(); }} />}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.muted}>Aucun événement disponible.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => { void router.push(`/events/${item.id}`); }}
            accessibilityRole="button"
            accessibilityLabel={`Voir ${item.name}`}
          >
            <Text style={styles.cardTitle}>{item.name}</Text>
            <Text style={styles.cardMeta}>
              {new Date(item.start_at).toLocaleString('fr-FR')} — {item.venue_name ?? 'Lieu à confirmer'}
            </Text>
            <Text style={styles.cardStatus}>{EVENT_STATUS_LABELS_FR[item.status] ?? item.status}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f8fafc' },
  logo: { width: 80, height: 80, alignSelf: 'center', marginBottom: 8 },
  title: { fontSize: 24, fontWeight: '700', color: '#1e293b', marginBottom: 12 },
  search: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    backgroundColor: 'white',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTitle: { fontSize: 18, fontWeight: '600', color: '#1e293b' },
  cardMeta: { fontSize: 13, color: '#64748b', marginTop: 4 },
  cardStatus: { fontSize: 12, color: '#1e40af', marginTop: 8, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  muted: { color: '#64748b', marginTop: 8, textAlign: 'center' },
  error: { color: '#dc2626', fontWeight: '600', textAlign: 'center' },
  button: { marginTop: 16, backgroundColor: '#1e40af', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  buttonText: { color: 'white', fontWeight: '600' },
});
