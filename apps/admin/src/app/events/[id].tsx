import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '@/lib/providers';
import { EVENT_STATUS_LABELS_FR, formatCents } from '@billetterie/shared';
import type { Event, TicketCategory } from '@billetterie/shared';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<TicketCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const eventResult = await supabase.from('events').select('*').eq('id', id).maybeSingle();
    const categoryResult = await supabase.from('ticket_categories').select('*').eq('event_id', id);
    const eventData = eventResult.data as Event | null;
    const categoryData = categoryResult.data as TicketCategory[] | null;
    setEvent(eventData);
    setCategories((categoryData ?? []) as unknown as TicketCategory[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const updateStatus = async (status: string) => {
    setError(null);
    const result = await supabase.from('events').update({ status }).eq('id', id).select('id');
    if (result.error !== null || (result.data?.length ?? 0) === 0) {
      setError('Changement de statut refusé (droits insuffisants ou transition interdite).');
      return;
    }
    void load();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.center}>
        <Text>Événement introuvable.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{event.name}</Text>
      <Text style={styles.meta}>{EVENT_STATUS_LABELS_FR[event.status] ?? event.status}</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <Text style={styles.description}>{event.description}</Text>
      <View style={styles.actions}>
        {event.status === 'draft' && <Pressable style={styles.button} onPress={() => void updateStatus('published')}><Text style={styles.buttonText}>Publier</Text></Pressable>}
        {event.status === 'published' && <Pressable style={styles.button} onPress={() => void updateStatus('sales_open')}><Text style={styles.buttonText}>Ouvrir ventes</Text></Pressable>}
        {event.status === 'sales_open' && <Pressable style={styles.button} onPress={() => void updateStatus('sales_closed')}><Text style={styles.buttonText}>Fermer ventes</Text></Pressable>}
        {!['completed', 'cancelled'].includes(event.status) && (
          <Pressable style={styles.dangerButton} onPress={() => void updateStatus('cancelled')}><Text style={styles.buttonText}>Annuler l&apos;événement</Text></Pressable>
        )}
      </View>
      <Text style={styles.section}>Catégories</Text>
      {categories.map((cat) => (
        <View key={cat.id} style={styles.card}>
          <Text style={styles.cardTitle}>{cat.name}</Text>
          <Text style={styles.cardMeta}>{formatCents(cat.price, cat.currency)} — vendus {cat.stock_sold} / stock {cat.stock_total ?? 'illimité'}</Text>
        </View>
      ))}
      <Pressable style={styles.button} onPress={() => router.back()}>
        <Text style={styles.buttonText}>Retour</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#1e293b' },
  meta: { fontSize: 14, color: '#1e40af', marginTop: 4, fontWeight: '600' },
  description: { fontSize: 15, color: '#334155', marginTop: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  button: { backgroundColor: '#1e40af', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, marginRight: 8, marginBottom: 8 },
  dangerButton: { backgroundColor: '#dc2626', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, marginRight: 8, marginBottom: 8 },
  buttonText: { color: 'white', fontWeight: '600' },
  section: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginTop: 24, marginBottom: 8 },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1e293b' },
  cardMeta: { fontSize: 13, color: '#64748b', marginTop: 4 },
  error: { color: '#dc2626', marginTop: 8, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
