import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '@/lib/providers';

export default function CreateEventScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('concert');
  const [description, setDescription] = useState('');
  const [venue, setVenue] = useState('');
  const [startAt, setStartAt] = useState(new Date(Date.now() + 86400000).toISOString());
  const [endAt, setEndAt] = useState(new Date(Date.now() + 90000000).toISOString());
  const [salesStart, setSalesStart] = useState(new Date().toISOString());
  const [salesEnd, setSalesEnd] = useState(new Date(Date.now() + 82800000).toISOString());
  const [categoryName, setCategoryName] = useState('Standard');
  const [price, setPrice] = useState('5000');
  const [stock, setStock] = useState('100');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Nom requis.');
      return;
    }
    setLoading(true);
    try {
      const eventResult = await supabase
        .from('events')
        .insert({
          name: name.trim(),
          description: description.trim() ? description.trim() : null,
          category: category.trim(),
          venue_name: venue.trim() ? venue.trim() : null,
          start_at: startAt,
          end_at: endAt,
          sales_start_at: salesStart,
          sales_end_at: salesEnd,
          status: 'published',
          is_public: true,
        })
        .select()
        .single();
      const eventData = eventResult.data as { id: string } | null;
      const eventError = eventResult.error as { message?: string } | null;
      if (eventError !== null || !eventData) {
        setError(eventError?.message ?? 'Création impossible.');
        return;
      }
      const priceCents = Math.max(0, Math.round(Number(price) * 100));
      const stockTotal = stock.trim() ? Number(stock) : null;
      const { error: categoryError } = await supabase.from('ticket_categories').insert({
        event_id: eventData.id,
        name: categoryName.trim() || 'Standard',
        type: 'paid',
        price: priceCents,
        currency: 'XOF',
        stock_total: stockTotal,
        is_active: true,
        sort_order: 0,
      });
      if (categoryError) {
        setError(categoryError.message);
        return;
      }
      // Move to sales_open
      await supabase.from('events').update({ status: 'sales_open' }).eq('id', eventData.id);
      router.replace('/events');
    } catch (err) {
      setError('Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  const input = (label: string, value: string, setter: (v: string) => void, placeholder?: string) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} value={value} onChangeText={setter} placeholder={placeholder} />
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Nouvel événement</Text>
        {error && <Text style={styles.error}>{error}</Text>}
        {input('Nom', name, setName)}
        {input('Catégorie', category, setCategory)}
        {input('Description', description, setDescription)}
        {input('Lieu', venue, setVenue)}
        {input('Début (ISO)', startAt, setStartAt)}
        {input('Fin (ISO)', endAt, setEndAt)}
        {input('Début vente (ISO)', salesStart, setSalesStart)}
        {input('Fin vente (ISO)', salesEnd, setSalesEnd)}
        <Text style={styles.section}>Catégorie de billet</Text>
        {input('Nom catégorie', categoryName, setCategoryName)}
        {input('Prix (unités)', price, setPrice)}
        {input('Stock (vide = illimité)', stock, setStock)}
        <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={() => void handleSubmit()} disabled={loading}>
          {loading ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>Créer</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#1e293b', marginBottom: 12 },
  section: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginTop: 16, marginBottom: 8 },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 13, color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: 'white' },
  button: { backgroundColor: '#1e40af', borderRadius: 8, paddingVertical: 16, alignItems: 'center', marginTop: 16 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: 'white', fontWeight: '600', fontSize: 16 },
  error: { color: '#dc2626', marginBottom: 8 },
});
