import { Stack } from 'expo-router';
import { Providers } from '@/lib/providers';

export default function RootLayout() {
  return (
    <Providers>
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(dashboard)/" />
      </Stack>
    </Providers>
  );
}