import { memo, useEffect, useRef } from "react";
import { Animated, AppState, Easing, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { useAppTheme } from "../context/ThemeContext";

const samples = Array.from({ length: 33 }, (_, i) => i / 32);
const paints = {
  amber: ["#fff9c9", "#ffbc5d", "#e96c20"],
  berry: ["#fff1fa", "#ff96b6", "#ad336d"],
  mint: ["#eefffc", "#68dece", "#188889"],
  lilac: ["#f6f0ff", "#c4b0fa", "#7553c6"],
} as const;
type Finish = keyof typeof paints;
function Pearl({ size, finish }: { size: number; finish: Finish }) {
  const [glint, body, rim] = paints[finish];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="pearl" cx="32%" cy="25%" rx="75%" ry="75%">
          <Stop offset="0" stopColor={glint} />
          <Stop offset="0.55" stopColor={body} />
          <Stop offset="1" stopColor={rim} />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="50" r="49" fill="url(#pearl)" />
      <Ellipse
        cx="33"
        cy="23"
        rx="12"
        ry="6"
        rotation="-28"
        origin="33,23"
        fill="white"
        opacity={0.67}
      />
    </Svg>
  );
}
// Project a tilted circular orbit onto the screen. Depth changes the size and
// position of each sphere, with native interpolation between sampled angles.
export const Orbit = memo(function Orbit({
  flower = false,
  size = 82,
}: {
  flower?: boolean;
  size?: number;
}) {
  const { reduced, dark } = useAppTheme();
  const focused = useIsFocused();
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced || !focused) {
      phase.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: flower ? 28000 : 18000,
        useNativeDriver: true,
        easing: Easing.linear,
        isInteraction: false,
      }),
    );
    const play = (active: boolean) => {
      loop.stop();
      loop.reset();
      if (active) loop.start();
    };
    play(AppState.currentState === "active");
    const listener = AppState.addEventListener("change", (s) =>
      play(s === "active"),
    );
    return () => {
      listener.remove();
      loop.stop();
    };
  }, [flower, reduced, focused, phase]);
  const count = flower ? 7 : 4;
  const center = size * (flower ? 0.36 : 0.47);
  const finishes: Finish[] = flower
    ? ["berry", "berry", "berry", "berry", "berry", "berry", "berry"]
    : ["mint", "lilac", "berry", "amber"];
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        style={{ position: "absolute" }}
      >
        <Ellipse
          cx="50"
          cy="94"
          rx="27"
          ry="4"
          fill={dark ? "#000" : "#8c4467"}
          opacity={0.12}
        />
        {!flower && (
          <Ellipse
            cx="50"
            cy="50"
            rx="41"
            ry="30"
            stroke={dark ? "#d0b8eb" : "#a46e8c"}
            strokeWidth="1.5"
            strokeOpacity={0.52}
            rotation="-23"
            origin="50,50"
            fill="none"
          />
        )}
      </Svg>
      {finishes.map((finish, index) => {
        const radius = flower ? 0.285 : 0.41;
        const tilt = flower ? 0.36 : 0.75;
        const angle = flower ? 0 : -0.4;
        const diameter = size * (flower ? 0.307 : index % 2 ? 0.13 : 0.18);
        const points = samples.map((f) => {
          const t = (f + index / count) * 2 * Math.PI;
          const x = Math.cos(t) * radius,
            y = Math.sin(t) * radius * Math.cos(tilt),
            z = Math.sin(t) * radius * Math.sin(tilt);
          const scale = 1.8 / (1.8 - z);
          return [
            (x * Math.cos(angle) - y * Math.sin(angle)) * scale * size,
            (x * Math.sin(angle) + y * Math.cos(angle)) * scale * size,
            scale,
          ];
        });
        const coordinate = (col: number) =>
          phase.interpolate({
            inputRange: samples,
            outputRange: points.map((p) => p[col]),
          });
        return (
          <Animated.View
            key={index}
            style={{
              position: "absolute",
              left: (size - diameter) / 2,
              top: (size - diameter) / 2,
              transform: [
                { translateX: coordinate(0) },
                { translateY: coordinate(1) },
                { scale: coordinate(2) },
              ],
            }}
          >
            <Pearl size={diameter} finish={finish} />
          </Animated.View>
        );
      })}
      <View
        style={{
          position: "absolute",
          left: (size - center) / 2,
          top: (size - center) / 2,
        }}
      >
        <Pearl finish={dark && !flower ? "lilac" : "amber"} size={center} />
      </View>
    </View>
  );
});
