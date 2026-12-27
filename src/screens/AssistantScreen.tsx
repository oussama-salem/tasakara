import { useState } from "react";
import { Keyboard, View } from "react-native";
import { parseTaskCommand, splitCommands } from "../services/chatbotService";
import { useTasks } from "../hooks/useTasks";
import { useUserSettings } from "../hooks/useUserSettings";
import { auth } from "../config/firebase";
import { useAppTheme } from "../context/ThemeContext";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { TaskEditorModal } from "../components/TaskEditorModal";
import { Label, Field, row } from "../components/Controls";
import { ParsedTaskDraft } from "../types";
import { getValidationMessage } from "../utils/validation";
export function AssistantScreen() {
  const { create } = useTasks(),
    { device } = useUserSettings(),
    { fr } = useAppTheme();
  const [text, type] = useState(""),
    [drafts, set] = useState<ParsedTaskDraft[]>([]),
    [loading, busy] = useState(false);
  const [history, remember] = useState<string[]>([]),
    [info, show] = useState(""),
    [selected, choose] = useState<ParsedTaskDraft | null>(null);
  async function parse() {
    Keyboard.dismiss();
    busy(true);
    show("");
    set([]);
    try {
      const lines = splitCommands(text);
      if (!lines.length) throw Error("Describe a task first.");
      const token = device.cloudAssistant
        ? await auth.currentUser?.getIdToken().catch(() => undefined)
        : undefined;
      const result = await Promise.all(
        lines.map((line) => parseTaskCommand(line, token)),
      );
      set(result.map((r) => r.draft));
      remember((h) => [text, ...h].slice(0, 8));
      type("");
      show(
        result.some((r) => r.usedFallback)
          ? "Parsed on this device. Review before saving."
          : "Review each suggestion before saving.",
      );
    } catch (e) {
      show(getValidationMessage(e));
    } finally {
      busy(false);
    }
  }
  return (
    <ScreenContainer>
      <Label big>{fr ? "Assistant" : "Task assistant"}</Label>
      <GlassCard>
        <Label>What do you want to remember?</Label>
        <Label muted>
          Try “Call Sara tomorrow at 3 pm”. Use a new line for each task, up to
          eight.
        </Label>
        <Field
          multiline
          maxLength={1000}
          style={{ minHeight: 90, textAlignVertical: "top" }}
          placeholder="Describe a task…"
          value={text}
          onChangeText={type}
        />
        <AnimatedButton
          label="Preview tasks"
          onPress={parse}
          loading={loading}
        />
      </GlassCard>
      {!!info && <Label muted>{info}</Label>}
      {drafts.map((d, i) => (
        <GlassCard key={i}>
          <Label title>{d.title}</Label>
          <Label>
            {d.date} · {d.time} · {d.priority}
          </Label>
          {!!d.clarification && <Label muted>{d.clarification}</Label>}
          <View style={row}>
            <AnimatedButton label="Review & save" onPress={() => choose(d)} />
            <AnimatedButton
              variant="ghost"
              label="Dismiss"
              onPress={() => set((prev) => prev.filter((v) => v !== d))}
            />
          </View>
        </GlassCard>
      ))}
      {!!history.length && (
        <GlassCard>
          <Label>Recent requests · this session</Label>
          {history.map((h, i) => (
            <Label key={i} muted>
              {h}
            </Label>
          ))}
        </GlassCard>
      )}
      <TaskEditorModal
        visible={!!selected}
        task={selected}
        onClose={() => choose(null)}
        onSubmit={async (input) => {
          await create({ ...input, source: "chatbot" });
          set((prev) => prev.filter((v) => v !== selected));
          show("Task added.");
        }}
      />
    </ScreenContainer>
  );
}
