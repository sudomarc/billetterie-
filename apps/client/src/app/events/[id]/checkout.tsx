import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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

interface OrderSummary {
  id: string;
  status: string;
  subtotal_tickets: number;
  fees_fixed: number;
  commission_amount: number;
  total_amount: number;
  currency: string;
}

const ERROR_FR: Record<string, string> = {
  UNAUTHENTICATED: 'Session requise. Réessayez.',
  INVALID_EMAIL: 'Adresse email invalide.',
  INVALID_LINES: 'Sélectionnez au moins un billet.',
  INVALID_QUANTITY: 'Quantité invalide.',
  EVENT_NOT_FOUND: 'Événement introuvable.',
  EVENT_NOT_SELLING: "Les ventes ne sont pas ouvertes pour cet événement.",
  EVENT_ENDED: 'Cet événement est terminé.',
  SALES_NOT_STARTED: "Les ventes n'ont pas encore commencé.",
  SALES_ENDED: 'Les ventes sont terminées.',
  CATEGORY_NOT_FOUND: 'Catégorie de billet introuvable.',
  CATEGORY_INACTIVE: "Cette catégorie n'est plus disponible.",
  CURRENCY_MISMATCH: 'Devise incohérente pour cet événement. Contactez l’organisateur.',
  MAX_PER_ORDER_EXCEEDED: 'Nombre maximum de billets par commande dépassé.',
  INSUFFICIENT_STOCK: 'Stock insuffisant pour cette quantité.',
  COMMISSION_NOT_CONFIGURED: "Tarification non configurée pour cet événement.",
  ORDER_NOT_PAYABLE: "Cette commande n'est plus payable.",
  ORDER_EXPIRED: 'Commande expirée (réservation de 15 minutes dépassée). Recommencez.',
  ORDER_EMPTY: 'Commande sans billet.',
  FORBIDDEN: "Cette commande n'appartient pas à votre session.",
  IDEMPOTENCY_KEY_CONFLICT: 'Conflit de commande, recommencez.',
};

function messageFr(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  for (const [code, label] of Object.entries(ERROR_FR)) {
    if (raw.includes(code)) return label;
  }
  return fallback;
}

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
  const [summary, setSummary] = useState<OrderSummary | null>(null);
  // Clé stable pour tout le parcours : un retry réseau ne crée pas une
  // deuxième commande (avant : nouvelle clé à chaque tentative).
  const idempotencyKey = useRef(generateIdempotencyKey('ord'));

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
        if (fetchError) setError('Impossible de charger les billets. Vérifiez votre connexion.');
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  const remaining = (category: TicketCategory): number | null =>
    category.stock_total === null ? null : Math.max(0, category.stock_total - category.stock_sold);

  const setQty = (category: TicketCategory, value: number) => {
    const cap = Math.min(remaining(category) ?? 20, category.max_per_order ?? 20, 20);
    setQuantities((prev) => ({ ...prev, [category.id]: Math.max(0, Math.min(value, cap)) }));
  };

  const selected = categories.filter((category) => (quantities[category.id] ?? 0) > 0);
  const subtotalPreview = selected.reduce(
    (sum, category) => sum + category.price * (quantities[category.id] ?? 0),
    0
  );
  const previewCurrency = selected[0]?.currency ?? categories[0]?.currency ?? 'XOF';

  // Le checkout exige une session (create_order = auth.uid()). Session
  // invitée Supabase + profil 'customer' ; nécessite "Anonymous sign-ins"
  // activé dans le projet Supabase.
  const ensureSession = async (): Promise<boolean> => {
    const sessionResult = await supabase.auth.getSession();
    let userId = sessionResult.data.session?.user.id ?? null;
    if (!userId) {
      const anon = await supabase.auth.signInAnonymously();
      if (anon.error !== null || anon.data.user === null) {
        setError("Connexion invitée indisponible. Réessayez plus tard.");
        return false;
      }
      userId = anon.data.user.id;
    }
    const profile = await supabase
      .from('profiles')
      .upsert({ id: userId, role: 'customer' }, { onConflict: 'id', ignoreDuplicates: true });
    if (profile.error) {
      setError('Impossible de préparer votre session acheteur.');
      return false;
    }
    return true;
  };

  const handleCreateOrder = async () => {
    setError(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Adresse email invalide.');
      return;
    }
    if (selected.length === 0) {
      setError('Sélectionnez au moins un billet.');
      return;
    }
    if (new Set(selected.map((category) => category.currency)).size > 1) {
      setError('Les catégories sélectionnées ont des devises différentes.');
      return;
    }
    setSubmitting(true);
    try {
      if (!(await ensureSession())) return;
      const orderResult = await supabase.rpc('create_order', {
        p_event_id: id,
        p_customer_email: email.trim(),
        p_customer_phone: phone.trim() ? phone.trim() : null,
        p_customer_name: name.trim() ? name.trim() : null,
        p_lines: selected.map((category) => ({
          ticket_category_id: category.id,
          quantity: quantities[category.id] ?? 0,
        })),
        p_idempotency_key: idempotencyKey.current,
        p_currency: previewCurrency,
      });
      const orderId = orderResult.data as unknown as string | null;
      const orderError = orderResult.error as { message?: string } | null;
      if (orderError !== null || !orderId) {
        setError(messageFr(orderError?.message, 'Commande impossible.'));
        return;
      }
      const orderFetch = await supabase
        .from('orders')
        .select('id,status,subtotal_tickets,fees_fixed,commission_amount,total_amount,currency')
        .eq('id', orderId)
        .single();
      if (orderFetch.error !== null || orderFetch.data === null) {
        setError('Commande créée mais total illisible. Ne repayez pas, réessayez.');
        return;
      }
      const order = orderFetch.data as unknown as OrderSummary;
      if (order.status === 'confirmed') {
        router.replace(`/tickets/${orderId}`);
        return;
      }
      if (order.status !== 'pending') {
        idempotencyKey.current = generateIdempotencyKey('ord');
        setError('Cette commande a été annulée ou a expiré. Recommencez.');
        return;
      }
      setSummary(order);
    } catch {
      setError('Une erreur est survenue. Vérifiez votre connexion puis réessayez : la même commande sera reprise, pas dupliquée.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaySandbox = async () => {
    if (!summary) return;
    setError(null);
    setSubmitting(true);
    try {
      const paymentResult = await supabase.rpc('confirm_payment_mock', {
        p_order_id: summary.id,
        p_provider: 'orange_money',
      });
      const paymentError = paymentResult.error as { message?: string } | null;
      if (paymentError) {
        setError(messageFr(paymentError.message, 'Paiement impossible.'));
        return;
      }
      router.replace(`/tickets/${summary.id}`);
    } catch {
      setError('Une erreur est survenue pendant le paiement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!summary) return;
    setSubmitting(true);
    try {
      await supabase.rpc('cancel_order', { p_order_id: summary.id });
    } catch {
      // La réservation expirera d'elle-même après 15 minutes.
    } finally {
      setSummary(null);
      idempotencyKey.current = generateIdempotencyKey('ord');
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
        {categories.length === 0 && (
          <Text style={styles.muted}>Aucune catégorie de billet disponible.</Text>
        )}
        {categories.map((category) => {
          const left = remaining(category);
          return (
            <View key={category.id} style={styles.categoryRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.categoryName}>{category.name}</Text>
                <Text style={styles.categoryPrice}>{formatCents(category.price, category.currency)}</Text>
                <Text style={styles.muted}>
                  {left === null ? 'Stock illimité' : left === 0 ? 'Épuisé' : `${left} disponible(s)`}
                </Text>
              </View>
              <View style={styles.qtyControls}>
                <Pressable
                  style={styles.qtyButton}
                  onPress={() => setQty(category, (quantities[category.id] ?? 0) - 1)}
                  accessibilityRole="button"
                  accessibilityLabel={`Retirer un billet ${category.name}`}
                >
                  <Text style={styles.qtyButtonText}>-</Text>
                </Pressable>
                <Text style={styles.qtyValue}>{quantities[category.id] ?? 0}</Text>
                <Pressable
                  style={styles.qtyButton}
                  onPress={() => setQty(category, (quantities[category.id] ?? 0) + 1)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ajouter un billet ${category.name}`}
                >
                  <Text style={styles.qtyButtonText}>+</Text>
                </Pressable>
              </View>
            </View>
          );
        })}

        {summary === null ? (
          <>
            {selected.length > 0 && (
              <Text style={styles.preview}>
                Sous-total billets : {formatCents(subtotalPreview, previewCurrency)}
                {'\n'}Les frais fixes (une seule fois par commande) et la commission
                éventuelle seront affichés avant le paiement.
              </Text>
            )}
            <Text style={styles.section}>Coordonnées</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" accessibilityLabel="Email" />
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="Téléphone (+224...)" keyboardType="phone-pad" accessibilityLabel="Téléphone" />
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nom" accessibilityLabel="Nom" />
            <Pressable style={[styles.button, submitting && styles.buttonDisabled]} onPress={() => void handleCreateOrder()} disabled={submitting} accessibilityRole="button">
              {submitting ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>Voir le total à payer</Text>}
            </Pressable>
          </>
        ) : (
          <View style={styles.summaryBox}>
            <Text style={styles.section}>Total à payer</Text>
            <Text style={styles.summaryLine}>Billets : {formatCents(summary.subtotal_tickets, summary.currency)}</Text>
            <Text style={styles.summaryLine}>
              Frais fixes (une seule fois par commande) : {formatCents(summary.fees_fixed, summary.currency)}
            </Text>
            <Text style={styles.summaryLine}>Commission : {formatCents(summary.commission_amount, summary.currency)}</Text>
            <Text style={styles.summaryTotal}>Total : {formatCents(summary.total_amount, summary.currency)}</Text>
            <Text style={styles.muted}>
              Paiement simulé (sandbox) : aucun argent réel n&apos;est débité.
              Réservation valable 15 minutes.
            </Text>
            <Pressable style={[styles.button, submitting && styles.buttonDisabled]} onPress={() => void handlePaySandbox()} disabled={submitting} accessibilityRole="button">
              {submitting ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>Payer (sandbox)</Text>}
            </Pressable>
            <Pressable style={styles.cancelButton} onPress={() => void handleCancel()} disabled={submitting} accessibilityRole="button">
              <Text style={styles.cancelText}>Annuler la commande</Text>
            </Pressable>
          </View>
        )}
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
  muted: { color: '#64748b', fontSize: 13, marginTop: 4 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1e40af', alignItems: 'center', justifyContent: 'center' },
  qtyButtonText: { color: 'white', fontSize: 18, fontWeight: '700' },
  qtyValue: { fontSize: 16, fontWeight: '600', minWidth: 24, textAlign: 'center' },
  section: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginTop: 16, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, backgroundColor: 'white' },
  preview: { color: '#334155', fontSize: 14, marginTop: 12, lineHeight: 20 },
  summaryBox: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginTop: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  summaryLine: { fontSize: 15, color: '#334155', marginBottom: 6 },
  summaryTotal: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginVertical: 8 },
  button: { backgroundColor: '#1e40af', borderRadius: 8, paddingVertical: 16, alignItems: 'center', marginTop: 16 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: 'white', fontWeight: '600', fontSize: 16 },
  cancelButton: { paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  cancelText: { color: '#dc2626', fontWeight: '600' },
  error: { color: '#dc2626', marginBottom: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
