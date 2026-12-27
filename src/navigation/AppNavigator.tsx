import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePlanner } from "../context/PlannerContext";
import { useMemo } from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useNotificationManager } from "../hooks/useNotificationManager";

import { useUserSettings } from "../hooks/useUserSettings";
import { fonts } from "../theme";
import { AuthScreen } from "../screens/AuthScreen";
import { DashboardScreen } from "../screens/DashboardScreen";
import { PeriodTrackerScreen } from "../screens/PeriodTrackerScreen";
import { PomodoroScreen } from "../screens/PomodoroScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { TasksScreen } from "../screens/TasksScreen";

type Tabs = {
  Dashboard: undefined;
  Tasks: undefined;
  Focus: undefined;
  Period: undefined;
  Settings: undefined;
};
const Tab = createBottomTabNavigator<Tabs>();

function MainTabs({ showPeriodTracker }: { showPeriodTracker: boolean }) {
  const { colors, fr } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarLabel: (fr
          ? {
              Dashboard: "Accueil",
              Tasks: "Tâches",
              Focus: "Focus",
              Period: "Cycle",
              Settings: "Réglages",
            }
          : {
              Dashboard: "Home",
              Tasks: "Tasks",
              Focus: "Focus",
              Period: "Cycle",
              Settings: "Settings",
            })[route.name],
        tabBarLabelPosition: "below-icon",
        tabBarAllowFontScaling: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          borderTopColor: colors.border,
          backgroundColor: colors.tabBarBackground,
          height: 60 + insets.bottom,
          paddingBottom: 6 + insets.bottom,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bodyStrong,
          fontSize: 11,
        },
        tabBarIcon: ({ color, size }) => {
          const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
            Dashboard: "home",
            Tasks: "list-circle",
            Focus: "timer",
            Period: "calendar",
            Settings: "settings",
          };
          return (
            <Ionicons name={iconMap[route.name]} size={size} color={color} />
          );
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Tasks" component={TasksScreen} />
      <Tab.Screen name="Focus" component={PomodoroScreen} />
      {showPeriodTracker ? (
        <Tab.Screen name="Period" component={PeriodTrackerScreen} />
      ) : null}
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { user, initializing } = useAuth();
  const { colors } = useAppTheme();
  const { settings } = useUserSettings();
  const store = usePlanner();
  const issue = useNotificationManager(user?.uid);
  const navTheme = useMemo(
    () => ({
      ...DefaultTheme,
      colors: {
        ...DefaultTheme.colors,
        background: colors.background,
        card: colors.card,
        text: colors.text,
        primary: colors.primary,
        border: colors.border,
        notification: colors.accent,
      },
    }),
    [
      colors.accent,
      colors.background,
      colors.border,
      colors.card,
      colors.primary,
      colors.text,
    ],
  );

  const styles = useMemo(
    () => createStyles(colors.background, colors.textMuted),
    [colors.background, colors.textMuted],
  );

  if (initializing) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.loadingText}>Loading Tasakara...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      {user ? (
        <>
          <MainTabs showPeriodTracker={!!settings.showPeriod} />
          {!!(issue || store.storageError) && (
            <Text
              style={{
                backgroundColor: colors.card,
                color: colors.danger,
                textAlign: "center",
              }}
            >
              {store.storageError
                ? "Could not save changes. Check storage."
                : issue}
            </Text>
          )}
        </>
      ) : (
        <AuthScreen />
      )}
    </NavigationContainer>
  );
}

function createStyles(background: string, textMuted: string) {
  return StyleSheet.create({
    loading: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      backgroundColor: background,
    },
    loadingText: {
      color: textMuted,
      fontFamily: fonts.bodyStrong,
      fontSize: 14,
    },
  });
}
