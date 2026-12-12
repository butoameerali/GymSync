import { Href, Redirect } from 'expo-router';
import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function IndexGate() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  return <Redirect href={(isAuthenticated ? '/(tabs)' : '/(auth)/login') as Href} />;
}
