import { useLocalSearchParams } from 'expo-router';
// eslint-disable-next-line import/no-unresolved
import { toDataURL } from 'qrcode';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '@/lib/providers';
import { TICKET_STATUS_LABELS_FR } from '@billetterie/shared';
import type { Ticket } from '@billetterie/shared';

export default function TicketsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const { data, error: fetchError } = await supabase
        .from('tickets')
        .select('*')
        .eq('order_id', id);
      if (!mounted) return;
      if (fetchError) {
        const message = (fetchError as { message?: string }).message ?? 'Erreur';
        setError(message);
        setLoading(false);
        return;
      }
      const list = (data ?? []) as unknown as Ticket[];
      setTickets(list);
      const urls: Record<string, string> = {};
      await Promise.all(
        list.map(async (ticket) => {
          try {
            urls[ticket.id] = await toDataURL(ticket.qr_code_payload);
          } catch {
            urls[ticket.id] = '';
          }
        })
      );
      setQrUrls(urls);
      setLoading(false);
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

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Mes billets</Text>
      {tickets.length === 0 && <Text style={styles.muted}>Aucun billet disponible.</Text>}
      {tickets.map((ticket) => (
        <View key={ticket.id} style={styles.card}>
          {qrUrls[ticket.id] ? (
            <Image source={{ uri: qrUrls[ticket.id] }} style={styles.qr} />
          ) : null}
          <Text style={styles.code}>{ticket.unique_code}</Text>
          <Text style={styles.meta}>Statut : {TICKET_STATUS_LABELS_FR[ticket.status] ?? ticket.status}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#1e293b', marginBottom: 12 },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 12, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  qr: { width: 200, height: 200, marginBottom: 12 },
  code: { fontSize: 12, color: '#475569', marginBottom: 4 },
  meta: { fontSize: 13, color: '#1e40af', fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#dc2626' },
  muted: { color: '#64748b' },
});
