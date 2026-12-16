import { Stack } from 'expo-router';
import { Providers } from '@/lib/providers';

export default function RootLayout() {
  return (
    <Providers>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="index" />
        <Stack.Screen name="events" />
        <Stack.Screen name="events/[id]" />
        <Stack.Screen name="events/create" />
        <Stack.Screen name="scanner" />
      </Stack>
    </Providers>
  );
}