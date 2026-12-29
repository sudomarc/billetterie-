import { BarCodeScanner } from 'expo-barcode-scanner';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { supabase } from '@/lib/providers';
import { SCAN_STATUS_LABELS_FR } from '@billetterie/shared';

interface ScanResult {
  status: string;
  event_name?: string | null;
  category_name?: string | null;
  scanned_at?: string;
}

export default function ScannerScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      const { status } = await BarCodeScanner.requestPermissionsAsync();
      setHasPermission(String(status) === 'granted');
    })();
  }, []);

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scanned || loading) return;
    setScanned(true);
    setLoading(true);
    setError(null);
    try {
      const userResult = await supabase.auth.getUser();
      const scannerId = userResult.data.user?.id ?? null;
      const rpcResult = await supabase.rpc('validate_ticket_scan', {
        p_qr_payload: data,
        p_scanner_id: scannerId,
      });
      const rpcData = rpcResult.data as ScanResult | null;
      const rpcError = rpcResult.error as { message?: string } | null;
      if (rpcError) {
        setError('Scan refusé. Connectez-vous avec un compte contrôleur, propriétaire ou associé autorisé.');
        setResult(null);
      } else {
        setResult(rpcData);
      }
    } catch (err) {
      setError('Échec du scan.');
    } finally {
      setLoading(false);
      setTimeout(() => {
        setScanned(false);
        setResult(null);
        setError(null);
      }, 4000);
    }
  };

  if (hasPermission === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Accès caméra refusé.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <BarCodeScanner
        onBarCodeScanned={scanned ? undefined : (result) => { void handleBarCodeScanned(result as { data: string }); }}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.overlay}>
        {loading && <ActivityIndicator size="large" color="white" />}
        {error && <Text style={styles.error}>{error}</Text>}
        {result && (
          <View style={styles.resultBox}>
            <Text style={styles.resultStatus}>{SCAN_STATUS_LABELS_FR[result.status] ?? result.status}</Text>
            {result.event_name && <Text style={styles.resultMeta}>{result.event_name}</Text>}
            {result.category_name && <Text style={styles.resultMeta}>{result.category_name}</Text>}
          </View>
        )}
        <Pressable style={styles.resetButton} onPress={() => { setScanned(false); setResult(null); setError(null); }}>
          <Text style={styles.resetText}>Nouveau scan</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'black' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' },
  overlay: { position: 'absolute', bottom: 40, left: 16, right: 16, alignItems: 'center' },
  resultBox: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 12, padding: 16, marginBottom: 12, width: '100%' },
  resultStatus: { fontSize: 20, fontWeight: '700', color: '#1e293b', textAlign: 'center' },
  resultMeta: { fontSize: 14, color: '#475569', textAlign: 'center', marginTop: 4 },
  error: { color: '#dc2626', backgroundColor: 'white', padding: 8, borderRadius: 8, marginBottom: 12 },
  resetButton: { backgroundColor: '#1e40af', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  resetText: { color: 'white', fontWeight: '600' },
});
