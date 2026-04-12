import { useMemo } from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { useNotificationManager } from "../hooks/useNotificationManager";
import { useUserProfile } from "../hooks/useUserProfile";
import { useUserSettings } from "../hooks/useUserSettings";
import { fonts } from "../theme";
import { AssistantScreen } from "../screens/AssistantScreen";
import { AuthScreen } from "../screens/AuthScreen";
import { DashboardScreen } from "../screens/DashboardScreen";
import { PeriodTrackerScreen } from "../screens/PeriodTrackerScreen";
import { PomodoroScreen } from "../screens/PomodoroScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { TasksScreen } from "../screens/TasksScreen";

const Tab = createBottomTabNavigator();

function MainTabs({ showPeriodTracker }: { showPeriodTracker: boolean }) {
  const { colors } = useAppTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          borderTopColor: colors.border,
          backgroundColor: colors.tabBarBackground,
          height: 66,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bodyStrong,
          fontSize: 12,
        },
        tabBarIcon: ({ color, size }) => {
          const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
            Dashboard: "home",
            Tasks: "list-circle",
            Focus: "timer",
            Assistant: "sparkles",
            Period: "calendar",
            Settings: "settings",
          };
          return <Ionicons name={iconMap[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Tasks" component={TasksScreen} />
      <Tab.Screen name="Focus" component={PomodoroScreen} />
      <Tab.Screen name="Assistant" component={AssistantScreen} />
      {showPeriodTracker ? <Tab.Screen name="Period" component={PeriodTrackerScreen} /> : null}
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { user, initializing } = useAuth();
  const { colors } = useAppTheme();
  const { profile } = useUserProfile(user?.uid, user?.email);
  const { settings } = useUserSettings(user?.uid);

  useNotificationManager({
    uid: user?.uid,
    gender: profile.gender,
    notificationsEnabled: settings.remindersEnabled,
  });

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
    [colors.accent, colors.background, colors.border, colors.card, colors.primary, colors.text],
  );

  const styles = useMemo(() => createStyles(colors.background, colors.textMuted), [
    colors.background,
    colors.textMuted,
  ]);

  if (initializing) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.loadingText}>Loading Taskara...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      {user ? <MainTabs showPeriodTracker={profile.gender === "female"} /> : <AuthScreen />}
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
