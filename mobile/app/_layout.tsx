import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import { AppLoadingScreen } from '@/components/AppLoadingScreen';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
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

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <PlanningPeriodProvider>
            <TemperatureUnitProvider>
              <RootNavigator />
            </TemperatureUnitProvider>
          </PlanningPeriodProvider>
          <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
