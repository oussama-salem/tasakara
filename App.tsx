import { refreshChannelNames } from "./src/services/notificationService";
import { Component, PropsWithChildren, useEffect, useState } from "react";
import { ActivityIndicator, View, Text, Button } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Nunito_500Medium } from "@expo-google-fonts/nunito/500Medium";
import { Nunito_700Bold } from "@expo-google-fonts/nunito/700Bold";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { ThemeProvider } from "./src/context/ThemeContext";
import { PlannerProvider } from "./src/context/PlannerContext";
import { AppNavigator } from "./src/navigation/AppNavigator";
import { colors } from "./src/theme";
class Boundary extends Component<PropsWithChildren> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <View style={{ flex: 1, justifyContent: "center", padding: 32 }}>
        <Text>Taskara could not open this view.</Text>
        <Button
          title="Try again"
          onPress={() => this.setState({ failed: false })}
        />
      </View>
    ) : (
      this.props.children
    );
  }
}
function Workspace() {
  const { user } = useAuth();
  return (
    <PlannerProvider key={user?.uid ?? "signed-out"}>
      <ThemeProvider>
        <AppNavigator />
      </ThemeProvider>
    </PlannerProvider>
  );
}
export default function App() {
  const [loaded, error] = useFonts({
    Poppins_700Bold,
    Nunito_500Medium,
    Nunito_700Bold,
  });
  const [timeout, setTimeoutReached] = useState(false);
  useEffect(() => {
    void refreshChannelNames().catch(() => {});
    const timer = setTimeout(() => setTimeoutReached(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  if (!loaded && !error && !timeout)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  return (
    <SafeAreaProvider>
      <Boundary>
        <AuthProvider>
          <Workspace />
        </AuthProvider>
      </Boundary>
    </SafeAreaProvider>
  );
}
