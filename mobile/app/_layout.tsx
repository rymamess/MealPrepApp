import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import { AlertHost } from '@/components/AlertHost';
import { AppLoadingScreen } from '@/components/AppLoadingScreen';
import { OfflineBanner } from '@/components/OfflineBanner';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ConnectivityProvider, useConnectivity } from '@/contexts/ConnectivityContext';
import { PlanningPeriodProvider } from '@/contexts/PlanningPeriodContext';
import { TemperatureUnitProvider } from '@/contexts/TemperatureUnitContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

function RootNavigator() {
  const { token, loading } = useAuth();

  if (loading) return <AppLoadingScreen />;

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <Stack.Protected guard={!token}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="register" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!!token}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Recettes' }} />
        <Stack.Screen name="meals/[id]" options={{ title: 'Détails de la recette', headerBackTitle: 'Retour' }} />
        <Stack.Screen name="userMeals/[id]" options={{ title: 'Détails de ma recette', headerBackTitle: 'Retour' }} />
        <Stack.Screen name="userMeals/new" options={{ title: 'Nouvelle recette' }} />
        <Stack.Screen name="userMeals/edit/[id]" options={{ title: 'Modifier la recette' }} />
        <Stack.Screen name="change-password" options={{ title: 'Changer le mot de passe', headerBackTitle: 'Profil' }} />
        <Stack.Screen name="preferences" options={{ title: 'Mes ingrédients & magasins', headerBackTitle: 'Profil' }} />
        <Stack.Screen name="planning/pick-recipe" options={{ presentation: 'modal', title: 'Choisir une recette' }} />
        <Stack.Screen name="planning/duplicate" options={{ presentation: 'modal', title: 'Dupliquer la période' }} />
        <Stack.Screen name="planning/configure-entry" options={{ presentation: 'modal', title: 'Planifier la recette' }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack.Protected>
    </Stack>
  );
}

// Bannière hors-ligne en haut + navigateur dessous. Quand la bannière est visible, elle occupe la zone
// de la barre d'état : on annule l'inset du haut pour tout le reste (écrans et en-têtes), sinon le
// contenu serait décalé deux fois.
function AppShell() {
  const insets = useSafeAreaInsets();
  const { isOffline } = useConnectivity();
  const colorScheme = useColorScheme();

  return (
    <View style={{ flex: 1 }}>
      <OfflineBanner />
      <SafeAreaInsetsContext.Provider value={isOffline ? { ...insets, top: 0 } : insets}>
        <RootNavigator />
      <AlertHost />
      </SafeAreaInsetsContext.Provider>
      <StatusBar style={isOffline ? 'dark' : colorScheme === 'dark' ? 'light' : 'dark'} />
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <PlanningPeriodProvider>
            <TemperatureUnitProvider>
              <ConnectivityProvider>
                <AppShell />
              </ConnectivityProvider>
            </TemperatureUnitProvider>
          </PlanningPeriodProvider>
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
