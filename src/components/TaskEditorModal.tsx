import { useState, useRef } from "react";
import {
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
  Text,
  Pressable,
} from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { format } from "date-fns";
import { TaskInput } from "../types";
import { useAppTheme } from "../context/ThemeContext";
import { useUserSettings } from "../hooks/useUserSettings";
import { combineDateAndTime } from "../utils/date";
import { taskSchema, getValidationMessage } from "../utils/validation";
import { AnimatedButton } from "./AnimatedButton";

import { Label, Field, Choices, row } from "./Controls";
type Props = {
  visible: boolean;
  initialDate?: string;
  task?: TaskInput | null;
  editing?: boolean;
  onClose: () => void;
  onSubmit: (task: TaskInput) => Promise<unknown>;
};
export function TaskEditorModal(props: Props) {
  return props.visible ? <Editor {...props} /> : null;
}
const leads = [
  "Smart",
  "Off",
  "1 min",
  "10 min",
  "30 min",
  "1 hour",
  "1 day",
  "Custom",
] as const;
const mins = [-2, -1, 1, 10, 30, 60, 1440];
function Editor({ task, initialDate, editing, onSubmit, onClose }: Props) {
  const { colors, reduced, fr } = useAppTheme(),
    { settings } = useUserSettings(),
    insets = useSafeAreaInsets();
  const [data, set] = useState<TaskInput>(() => {
    const d = new Date(Date.now() + 3600000);
    return (
      task ?? {
        title: "",
        date: initialDate ?? format(d, "yyyy-MM-dd"),
        time: format(d, "HH:mm"),
        priority: settings.defaultPriority,
      }
    );
  });
  const [notes, changeNotes] = useState(
    data.checklist?.map((c) => c.label).join("\n") ?? "",
  );
  const [extra, expand] = useState(
    !!(data.description || data.checklist || data.category),
  );
  const [error, show] = useState(""),
    [busy, lock] = useState(false);
  const [custom, change] = useState(String(data.reminderMinutes ?? 15));
  const initial = mins.indexOf(
    data.reminderMinutes === 0 ? 1 : (data.reminderMinutes ?? -2),
  );
  const [lead, select] = useState<(typeof leads)[number]>(
    leads[initial] ?? "Custom",
  );
  const saving = useRef(false);
  function patch(p: Partial<TaskInput>) {
    set((prev) => ({ ...prev, ...p }));
    show("");
  }
  function pick(mode: "date" | "time") {
    DateTimePickerAndroid.open({
      mode,
      is24Hour: true,
      value: new Date(combineDateAndTime(data.date, data.time) ?? Date.now()),
      onChange: (e, d) => {
        if (e.type === "set" && d)
          patch({
            [mode]: format(d, mode === "date" ? "yyyy-MM-dd" : "HH:mm"),
          });
      },
    });
  }
  async function save() {
    if (saving.current) return;
    saving.current = true;
    lock(true);
    try {
      const reminderMinutes =
        lead === "Custom" ? Number(custom) : mins[leads.indexOf(lead)];
      if (
        lead === "Custom" &&
        (!custom.trim() ||
          reminderMinutes < 1 ||
          !Number.isInteger(reminderMinutes))
      )
        throw Error("Enter at least one minute.");
      const checklist = notes
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label, i) => ({
          label,
          done: data.checklist?.[i]?.label === label && data.checklist[i].done,
        }));
      const values = taskSchema.parse({ ...data, reminderMinutes, checklist });
      await onSubmit({ ...values, source: data.source });
      onClose();
    } catch (e) {
      show(getValidationMessage(e));
    } finally {
      saving.current = false;
      lock(false);
    }
  }
  return (
    <Modal
      visible
      transparent
      animationType={reduced ? "none" : "slide"}
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          paddingTop: insets.top + 8,
          backgroundColor: "#23172D66",
        }}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={busy ? undefined : onClose}
        />
        <View
          style={{
            alignSelf: "center",
            width: "100%",
            maxWidth: 620,
            maxHeight: "100%",
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            backgroundColor: colors.card,
            paddingBottom: insets.bottom + 8,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 18, gap: 12 }}
          >
            <Label title>
              {editing
                ? fr
                  ? "Modifier la tâche"
                  : "Edit task"
                : fr
                  ? "Nouvelle tâche"
                  : "New task"}
            </Label>
            <Field
              label={fr ? "Titre" : "Title"}
              placeholder="What needs doing?"
              value={data.title}
              onChangeText={(title) => patch({ title })}
              maxLength={120}
              returnKeyType="done"
            />
            <View style={row}>
              {(["date", "time"] as const).map((mode) => (
                <View style={{ flexGrow: 1 }} key={mode}>
                  {Platform.OS === "android" ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => pick(mode)}
                      style={{
                        borderRadius: 16,
                        padding: 12,
                        backgroundColor: colors.cardSoft,
                      }}
                    >
                      <Label muted>{mode === "date" ? "Date" : "Time"}</Label>
                      <Label>{data[mode]}</Label>
                    </Pressable>
                  ) : (
                    <Field
                      label={mode}
                      value={data[mode]}
                      onChangeText={(v) => patch({ [mode]: v })}
                    />
                  )}
                </View>
              ))}
            </View>
            <Label muted>Priority</Label>
            <Choices
              values={["low", "medium", "high"] as const}
              value={data.priority}
              onChange={(priority) => patch({ priority })}
            />
            <Label muted>Repeat</Label>
            <Choices
              values={["none", "daily", "weekly", "monthly"] as const}
              value={data.repeat ?? "none"}
              onChange={(repeat) => patch({ repeat })}
            />
            <Label muted>
              Remind me
              {!settings.remindersEnabled ? " · alerts off in Settings" : ""}
            </Label>
            <Choices
              values={leads}
              value={lead}
              onChange={(v) => {
                select(v);
                if (v === "Custom" && Number(custom) < 1) change("15");
              }}
            />
            {lead === "Custom" && (
              <Field
                keyboardType="numeric"
                label="Minutes before (1–10080)"
                value={custom}
                onChangeText={change}
              />
            )}
            <AnimatedButton
              variant="ghost"
              label={extra ? "Hide details" : "+ Notes, category & checklist"}
              onPress={() => expand(!extra)}
            />
            {extra && (
              <>
                <Field
                  label="Category"
                  value={data.category ?? ""}
                  onChangeText={(category) => patch({ category })}
                />
                <Field
                  multiline
                  label="Description"
                  value={data.description ?? ""}
                  onChangeText={(description) => patch({ description })}
                />
                <Field
                  multiline
                  label="Checklist · one item per line"
                  value={notes}
                  onChangeText={changeNotes}
                />
              </>
            )}
          </ScrollView>
          {!!error && (
            <Text
              accessibilityRole="alert"
              style={{ color: colors.danger, textAlign: "center" }}
            >
              {error}
            </Text>
          )}
          <View style={[row, { paddingHorizontal: 14, paddingTop: 6 }]}>
            <AnimatedButton
              label={fr ? "Annuler" : "Cancel"}
              variant="ghost"
              disabled={busy}
              onPress={onClose}
              style={{ flex: 1 }}
            />
            <AnimatedButton
              label={editing ? "Save" : fr ? "Ajouter" : "Add task"}
              onPress={save}
              loading={busy}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
