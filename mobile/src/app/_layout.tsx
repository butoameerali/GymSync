import { DarkTheme, DefaultTheme, Href, Redirect, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { AppThemeProvider, useThemeMode } from '../context/ThemeContext';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { isAuthenticated, isGuest, isLoading } = useAuth();
  const segments = useSegments() as string[];

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  if (isLoading) return null;

  const inAuthGroup = segments[0] === '(auth)';

  if (!isAuthenticated && !inAuthGroup) {
    return <Redirect href={'/(auth)/login' as Href} />;
  }

  if (isAuthenticated && !isGuest && inAuthGroup) {
    return <Redirect href={'/(tabs)' as Href} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="rankings" options={{ headerShown: true, title: 'League Rankings' }} />
      <Stack.Screen name="gyms" options={{ headerShown: true, title: 'Explore Gyms' }} />
      <Stack.Screen name="my-gym" options={{ headerShown: true, title: 'Your Gym' }} />
      <Stack.Screen name="notifications" options={{ headerShown: true, title: 'Notifications' }} />
      <Stack.Screen name="store" options={{ headerShown: true, title: 'GymSync Store' }} />
      <Stack.Screen name="settings" options={{ headerShown: true, title: 'Settings & Bio' }} />
      <Stack.Screen name="chat/[contact]" options={{ headerShown: true, title: 'Chat' }} />
    </Stack>
  );
}

function ThemedRoot() {
  const { scheme } = useThemeMode();

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <RootNavigator />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <AppThemeProvider>
        <ThemedRoot />
      </AppThemeProvider>
    </AuthProvider>
  );
}
