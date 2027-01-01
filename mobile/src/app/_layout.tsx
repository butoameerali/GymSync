import { DarkTheme, DefaultTheme, Href, Redirect, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { MedicalDisclaimerModal } from '../components/modals/MedicalDisclaimerModal';
import { OnboardingModal } from '../components/modals/OnboardingModal';
import { Colors } from '../constants/theme';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { AppThemeProvider, useThemeMode } from '../context/ThemeContext';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const {
    isAuthenticated,
    isGuest,
    isLoading,
    needsDisclaimer,
    acceptDisclaimer,
    showOnboarding,
    completeOnboarding,
    skipOnboarding,
  } = useAuth();
  const { scheme } = useThemeMode();
  const colors = Colors[scheme];
  const segments = useSegments() as string[];

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  if (isLoading) return null;

  const inAuthGroup = segments[0] === '(auth)';
  const inLegalRoute = segments[0] === 'legal';

  if (!isAuthenticated && !inAuthGroup && !inLegalRoute) {
    return <Redirect href={'/(auth)/login' as Href} />;
  }

  if (isAuthenticated && !isGuest && inAuthGroup) {
    return <Redirect href={'/(tabs)' as Href} />;
  }

  const headerOpts = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.backgroundElement },
    headerTintColor: colors.text,
    headerShadowVisible: false,
    contentStyle: { backgroundColor: colors.background },
  };

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="rankings" options={{ ...headerOpts, title: 'League Rankings' }} />
        <Stack.Screen name="gyms" options={{ ...headerOpts, title: 'Explore Gyms' }} />
        <Stack.Screen name="gym/[id]" options={{ ...headerOpts, title: 'Gym Details' }} />
        <Stack.Screen name="my-gym" options={{ ...headerOpts, title: 'Your Gym' }} />
        <Stack.Screen name="notifications" options={{ ...headerOpts, title: 'Notifications' }} />
        <Stack.Screen name="store" options={{ ...headerOpts, title: 'GymSync Store' }} />
        <Stack.Screen name="settings" options={{ ...headerOpts, title: 'Settings & Privacy' }} />
        <Stack.Screen name="chat/[contact]" options={{ ...headerOpts, title: 'Chat' }} />
        <Stack.Screen name="post/[id]" options={{ ...headerOpts, title: 'Post' }} />
        <Stack.Screen name="events" options={{ ...headerOpts, title: 'Events' }} />
        <Stack.Screen name="reels" options={{ headerShown: false }} />
        <Stack.Screen name="profile/[userName]" options={{ ...headerOpts, title: 'Athlete Profile' }} />
        <Stack.Screen name="weight-loss" options={{ ...headerOpts, title: 'Weight Loss Program' }} />
        <Stack.Screen name="food-log" options={{ ...headerOpts, title: 'Food Log & Nutrition' }} />
        <Stack.Screen name="running" options={{ ...headerOpts, title: 'Running & NEAT Tracker' }} />
        <Stack.Screen name="ai-coach" options={{ ...headerOpts, title: 'GymSync AI Coach' }} />
        <Stack.Screen name="dashboard" options={{ ...headerOpts, title: 'Fitness Dashboard' }} />
        <Stack.Screen name="complaints" options={{ ...headerOpts, title: 'Support & Complaints' }} />
        <Stack.Screen name="legal/[type]" options={{ ...headerOpts, title: 'Legal' }} />
        <Stack.Screen name="gym-owner" options={{ ...headerOpts, title: 'Gym Owner Portal' }} />
        <Stack.Screen name="gym-trainer" options={{ ...headerOpts, title: 'Trainer Portal' }} />
      </Stack>

      {!inAuthGroup && !inLegalRoute ? (
        <>
          <MedicalDisclaimerModal visible={needsDisclaimer} onAccept={acceptDisclaimer} />
          <OnboardingModal
            visible={!needsDisclaimer && showOnboarding && !isGuest}
            onComplete={completeOnboarding}
            onSkip={skipOnboarding}
          />
        </>
      ) : null}
    </>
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
