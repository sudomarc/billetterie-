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
  const [currency, setCurrency] = useState('XOF');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Nom requis.');
      return;
    }
    const priceUnits = Number(price.replace(',', '.'));
    if (!Number.isFinite(priceUnits) || priceUnits < 0) {
      setError('Prix invalide (nombre positif attendu).');
      return;
    }
    const stockTotal = stock.trim() ? Number(stock) : null;
    if (stockTotal !== null && (!Number.isInteger(stockTotal) || stockTotal <= 0)) {
      setError('Stock invalide (entier positif, ou vide = illimité).');
      return;
    }
    const devise = currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(devise)) {
      setError('Devise invalide (code ISO 3 lettres, ex : XOF, GNF).');
      return;
    }
    const dates = [startAt, endAt, salesStart, salesEnd].map((value) => new Date(value).getTime());
    if (dates.some((value) => Number.isNaN(value))) {
      setError('Dates invalides (format ISO attendu).');
      return;
    }
    if (dates[1]! <= dates[0]!) {
      setError('La fin doit être après le début.');
      return;
    }
    setLoading(true);
    try {
      // organizer_id est NOT NULL : sans lui, la création échouait toujours.
      const userResult = await supabase.auth.getUser();
      const organizerId = userResult.data.user?.id ?? null;
      if (!organizerId) {
        setError('Connectez-vous avant de créer un événement.');
        return;
      }
      const eventResult = await supabase
        .from('events')
        .insert({
          organizer_id: organizerId,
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
        setError('Création impossible (droits insuffisants ?).');
        return;
      }
      const { error: categoryError } = await supabase.from('ticket_categories').insert({
        event_id: eventData.id,
        name: categoryName.trim() || 'Standard',
        type: priceUnits === 0 ? 'free' : 'paid',
        price: Math.round(priceUnits * 100),
        currency: devise,
        stock_total: stockTotal,
        is_active: true,
        sort_order: 0,
      });
      if (categoryError) {
        // Pas d'événement publié orphelin sans catégorie.
        await supabase.from('events').delete().eq('id', eventData.id);
        setError('Création de la catégorie impossible, événement annulé.');
        return;
      }
      // Aligner la devise de l'accord de commission (créé par trigger en XOF)
      // sur celle des billets, sinon create_order rejettera les commandes.
      if (devise !== 'XOF') {
        const commissionResult = await supabase
          .from('event_commissions')
          .update({ currency: devise })
          .eq('event_id', eventData.id)
          .select('event_id');
        if (commissionResult.error !== null || (commissionResult.data?.length ?? 0) === 0) {
          setError("Événement créé, mais devise de commission non alignée (propriétaire requis). Corrigez avant d'ouvrir les ventes.");
          return;
        }
      }
      const openResult = await supabase
        .from('events')
        .update({ status: 'sales_open' })
        .eq('id', eventData.id)
        .select('id');
      if (openResult.error !== null || (openResult.data?.length ?? 0) === 0) {
        setError("Événement créé mais ventes non ouvertes. Ouvrez-les depuis le détail de l'événement.");
        return;
      }
      router.replace('/events');
    } catch {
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
        {input('Devise (XOF, GNF...)', currency, setCurrency)}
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
