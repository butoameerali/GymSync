import { Tabs } from 'expo-router';
import { Dumbbell, Home, Menu, MessageSquare, Search } from 'lucide-react-native';
import React from 'react';
import { Platform } from 'react-native';
import { useTheme } from '../../hooks/use-theme';

export default function TabsLayout() {
  const colors = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.backgroundElement,
        },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        sceneStyle: {
          flex: 1,
          backgroundColor: colors.background,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          backgroundColor: colors.backgroundElement,
          borderTopColor: colors.border,
          height: Platform.OS === 'web' ? 70 : undefined,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'web' ? 10 : undefined,
        },
        tabBarItemStyle: {
          height: Platform.OS === 'web' ? 58 : undefined,
          paddingVertical: 4,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          lineHeight: 15,
          height: Platform.OS === 'web' ? 16 : undefined,
          fontWeight: '700',
          marginBottom: Platform.OS === 'web' ? 2 : 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'GymSync',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          headerTitle: 'Search',
          tabBarIcon: ({ color, size }) => <Search size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="workout"
        options={{
          title: 'Workout',
          headerTitle: 'Workout Hub',
          tabBarIcon: ({ color, size }) => <Dumbbell size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Chat',
          headerTitle: 'Messages',
          tabBarIcon: ({ color, size }) => <MessageSquare size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          href: null,
          title: 'Profile',
          headerTitle: 'My Profile',
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          headerTitle: 'Menu',
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      />
      <Tabs.Screen name="rankings" options={{ href: null, headerTitle: 'League Rankings' }} />
    </Tabs>
  );
}
