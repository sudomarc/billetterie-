import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { supabase } from '@/lib/providers';
import { formatCents } from '@billetterie/shared';
import type { Event, TicketCategory } from '@billetterie/shared';

export default function EventDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const [event, setEvent] = useState<Event | null>(null);
  const [categories, setCategories] = useState<TicketCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      setError(null);
      const eventResult = await supabase
        .from('events')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      const eventData = eventResult.data as unknown as Event | null;
      const eventError = eventResult.error;

      if (eventError !== null || !eventData) {
        if (mounted) {
          setError(eventError?.message ?? 'Événement introuvable.');
          setLoading(false);
        }
        return;
      }

      const { data: categoryData, error: categoryError } = await supabase
        .from('ticket_categories')
        .select('*')
        .eq('event_id', id)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (mounted) {
        setEvent(eventData);
        setCategories((categoryData ?? []) as TicketCategory[]);
        if (categoryError) setError(categoryError.message);
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  if (error !== null || !event) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? 'Événement introuvable.'}</Text>
        <Pressable style={styles.button} onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.buttonText}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  const now = Date.now();
  const isAvailable =
    ['published', 'sales_open'].includes(event.status) &&
    new Date(event.end_at).getTime() > now &&
    (!event.sales_start_at || new Date(event.sales_start_at).getTime() <= now) &&
    (!event.sales_end_at || new Date(event.sales_end_at).getTime() >= now);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{event.name}</Text>
      <Text style={styles.meta}>{event.category}</Text>
      <Text style={styles.description}>{event.description}</Text>
      <View style={styles.infoBlock}>
        <Text style={styles.infoLabel}>Lieu</Text>
        <Text style={styles.infoValue}>{event.venue_name ?? 'À confirmer'} {event.venue_address ? `— ${event.venue_address}` : ''}</Text>
      </View>
      <View style={styles.infoBlock}>
        <Text style={styles.infoLabel}>Date</Text>
        <Text style={styles.infoValue}>{new Date(event.start_at).toLocaleString('fr-FR')} → {new Date(event.end_at).toLocaleString('fr-FR')}</Text>
      </View>
      <Text style={styles.sectionTitle}>Catégories de billets</Text>
      {categories.length === 0 && <Text style={styles.muted}>Aucune catégorie disponible.</Text>}
      {categories.map((category) => {
        const remaining = category.stock_total === null ? null : Math.max(0, category.stock_total - category.stock_sold);
        return (
          <View key={category.id} style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <Text style={styles.categoryName}>{category.name}</Text>
              <Text style={styles.categoryPrice}>{formatCents(category.price, category.currency)}</Text>
            </View>
            {category.description ? <Text style={styles.muted}>{category.description}</Text> : null}
            <Text style={styles.muted}>
              {remaining === null ? 'Stock illimité' : `${remaining} disponible(s)`}
            </Text>
            {!isAvailable && <Text style={styles.warning}>Ventes fermées</Text>}
          </View>
        );
      })}
      {isAvailable && (
        <Pressable style={styles.button} onPress={() => { void router.push(`/events/${event.id}/checkout`); }} accessibilityRole="button">
          <Text style={styles.buttonText}>Acheter des billets</Text>
        </Pressable>
      )}
      {!isAvailable && (
        <Text style={styles.warning}>Cet événement n&apos;est pas disponible à la vente.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 26, fontWeight: '700', color: '#1e293b' },
  meta: { fontSize: 14, color: '#1e40af', marginTop: 4, fontWeight: '600' },
  description: { fontSize: 15, color: '#334155', marginTop: 12, lineHeight: 22 },
  infoBlock: { marginTop: 16 },
  infoLabel: { fontSize: 12, color: '#64748b', fontWeight: '600', textTransform: 'uppercase' },
  infoValue: { fontSize: 15, color: '#1e293b', marginTop: 4 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#1e293b', marginTop: 24, marginBottom: 8 },
  categoryCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  categoryName: { fontSize: 16, fontWeight: '600', color: '#1e293b' },
  categoryPrice: { fontSize: 16, fontWeight: '700', color: '#1e40af' },
  muted: { color: '#64748b', marginTop: 4, fontSize: 13 },
  warning: { color: '#dc2626', marginTop: 8, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  error: { color: '#dc2626', textAlign: 'center', marginBottom: 16 },
  button: { backgroundColor: '#1e40af', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  buttonText: { color: 'white', fontWeight: '600' },
});
