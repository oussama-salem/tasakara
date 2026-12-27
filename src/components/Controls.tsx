import {
  Text,
  Pressable,
  View,
  TextInput,
  TextInputProps,
  Switch,
  StyleSheet,
} from "react-native";
import { useAppTheme } from "../context/ThemeContext";
import { fonts, radius, spacing } from "../theme";
import { PropsWithChildren } from "react";
export const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: 8,
  flexWrap: "wrap",
} as const;
export function Label({
  children,
  title,
  muted,
  big,
}: { title?: boolean; muted?: boolean; big?: boolean } & PropsWithChildren) {
  const { colors } = useAppTheme();
  return (
    <Text
      style={{
        color: muted ? colors.textMuted : colors.text,
        fontFamily:
          title || big ? fonts.heading : muted ? fonts.body : fonts.bodyStrong,
        fontSize: big ? 27 : title ? 19 : muted ? 14 : 16,
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Field({
  label,
  style,
  ...props
}: TextInputProps & { label?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 4 }}>
      {!!label && <Label muted>{label}</Label>}
      <TextInput
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor={colors.textMuted}
        {...props}
        style={[
          styles.field,
          {
            backgroundColor: colors.cardSoft,
            borderColor: colors.border,
            color: colors.text,
          },
          style,
        ]}
      />
    </View>
  );
}
export function Choices<T extends string>({
  values,
  value,
  onChange,
}: {
  values: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={row}>
      {values.map((v) => (
        <Pressable
          key={v}
          accessibilityRole="radio"
          accessibilityState={{ checked: v === value }}
          onPress={() => onChange(v)}
          style={{
            backgroundColor: v === value ? colors.backgroundAlt : colors.card,
            borderRadius: 18,
            paddingHorizontal: 13,
            paddingVertical: 9,
            borderWidth: 1,
            borderColor: v === value ? colors.primary : colors.border,
          }}
        >
          <Text
            style={{
              fontFamily: fonts.bodyStrong,
              color: v === value ? colors.primaryDark : colors.textMuted,
              textTransform: "capitalize",
            }}
          >
            {v}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[row, { flexWrap: "nowrap", justifyContent: "space-between" }]}
    >
      <Label>{label}</Label>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  field: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 16,
  },
});
