import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '@/lib/providers';
import { formatCents, generateIdempotencyKey } from '@billetterie/shared';
import type { TicketCategory } from '@billetterie/shared';

export default function CheckoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [categories, setCategories] = useState<TicketCategory[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const { data, error: fetchError } = await supabase
        .from('ticket_categories')
        .select('*')
        .eq('event_id', id)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (mounted) {
        setCategories((data ?? []) as TicketCategory[]);
        if (fetchError) setError(fetchError.message);
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  const setQty = (categoryId: string, value: number) => {
    setQuantities((prev) => ({ ...prev, [categoryId]: Math.max(0, value) }));
  };

  const selectedLines = categories
    .filter((category) => (quantities[category.id] ?? 0) > 0)
    .map((category) => ({ ticket_category_id: category.id, quantity: quantities[category.id] ?? 0 }));

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim()) {
      setError('Email requis.');
      return;
    }
    if (selectedLines.length === 0) {
      setError('Sélectionnez au moins un billet.');
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = generateIdempotencyKey('ord');
      const orderResult = await supabase.rpc('create_order', {
        p_event_id: id,
        p_customer_email: email.trim(),
        p_customer_phone: phone.trim() ? phone.trim() : null,
        p_customer_name: name.trim() ? name.trim() : null,
        p_lines: selectedLines,
        p_idempotency_key: idempotencyKey,
        p_currency: 'XOF',
      });
      const orderId = orderResult.data as unknown as string | null;
      const orderError = orderResult.error as { message?: string } | null;
      if (orderError !== null || !orderId) {
        setError(orderError?.message ?? 'Commande impossible.');
        return;
      }
      const paymentResult = await supabase.rpc('confirm_payment_mock', {
        p_order_id: orderId,
        p_provider: 'orange_money',
      });
      const paymentError = paymentResult.error as { message?: string } | null;
      if (paymentError) {
        setError(paymentError?.message ?? 'Paiement impossible.');
        return;
      }
      router.replace(`/tickets/${orderId}`);
    } catch (err) {
      setError('Une erreur est survenue.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Commande</Text>
        {error && <Text style={styles.error}>{error}</Text>}
        {categories.map((category) => (
          <View key={category.id} style={styles.categoryRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.categoryName}>{category.name}</Text>
              <Text style={styles.categoryPrice}>{formatCents(category.price, category.currency)}</Text>
            </View>
            <View style={styles.qtyControls}>
              <Pressable style={styles.qtyButton} onPress={() => setQty(category.id, (quantities[category.id] ?? 0) - 1)}>
                <Text style={styles.qtyButtonText}>-</Text>
              </Pressable>
              <Text style={styles.qtyValue}>{quantities[category.id] ?? 0}</Text>
              <Pressable style={styles.qtyButton} onPress={() => setQty(category.id, (quantities[category.id] ?? 0) + 1)}>
                <Text style={styles.qtyButtonText}>+</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <Text style={styles.section}>Coordonnées</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" />
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="Téléphone (+225...)" keyboardType="phone-pad" />
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nom" />
        <Pressable style={[styles.button, submitting && styles.buttonDisabled]} onPress={() => void handleSubmit()} disabled={submitting}>
          {submitting ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>Payer (sandbox)</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#1e293b', marginBottom: 12 },
  categoryRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  categoryName: { fontSize: 16, fontWeight: '600', color: '#1e293b' },
  categoryPrice: { fontSize: 14, color: '#1e40af', marginTop: 2 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#1e40af', alignItems: 'center', justifyContent: 'center' },
  qtyButtonText: { color: 'white', fontSize: 18, fontWeight: '700' },
  qtyValue: { fontSize: 16, fontWeight: '600', minWidth: 24, textAlign: 'center' },
  section: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginTop: 16, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, backgroundColor: 'white' },
  button: { backgroundColor: '#1e40af', borderRadius: 8, paddingVertical: 16, alignItems: 'center', marginTop: 16 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: 'white', fontWeight: '600', fontSize: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#dc2626', marginBottom: 8 },
});
