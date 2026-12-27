import { useState, useMemo } from "react";
import { FlatList, View, Pressable, Alert, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../context/ThemeContext";
import { useTasks } from "../hooks/useTasks";
import { useNow } from "../hooks/useNow";
import { filters, sorts, selectTasks } from "../services/tasksService";
import { formatDateLabel, formatTimeLabel } from "../utils/date";
import { Task } from "../types";
import { AnimatedButton } from "../components/AnimatedButton";
import { GlassCard } from "../components/GlassCard";
import { ScreenContainer } from "../components/ScreenContainer";
import { TaskEditorModal } from "../components/TaskEditorModal";
import { Label, Field, Choices, row } from "../components/Controls";
import { fonts } from "../theme";
export function TasksScreen() {
  const { colors, fr } = useAppTheme(),
    {
      tasks,
      create,
      update,
      remove,
      restore,
      toggleCompleted,
      incompleteCount,
      completedCount,
    } = useTasks();
  const [editor, open] = useState<{ task?: Task; copy?: boolean } | null>(null);
  const [deleted, undo] = useState<Task | null>(null);
  const [q, search] = useState(""),
    [filter, filterBy] = useState<(typeof filters)[number]>("All"),
    [sort, sortBy] = useState<(typeof sorts)[number]>("Due date");
  const [options, show] = useState(false);
  const now = useNow();
  const items = useMemo(
    () => selectTasks(tasks, filter, sort, q, now),
    [tasks, filter, sort, q, now],
  );
  function act(action: Promise<unknown>) {
    void action.catch((e) => Alert.alert("Change failed", e.message));
  }
  return (
    <ScreenContainer scroll={false}>
      <FlatList
        data={items}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ paddingBottom: 32, gap: 12 }}
        initialNumToRender={8}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={[row, { justifyContent: "space-between" }]}>
              <View>
                <Label big>{fr ? "Mes tâches" : "My tasks"}</Label>
                <Label muted>
                  {incompleteCount} open · {completedCount} done
                </Label>
              </View>
              <AnimatedButton
                label={fr ? "+ Ajouter" : "+ New task"}
                onPress={() => open({})}
              />
            </View>
            <View style={row}>
              <View style={{ flex: 1 }}>
                <Field
                  placeholder={fr ? "Rechercher" : "Search tasks"}
                  value={q}
                  onChangeText={search}
                />
              </View>
              <Pressable
                accessibilityLabel="Sort tasks"
                onPress={() => show(!options)}
                style={{ padding: 10 }}
              >
                <Ionicons
                  name="options-outline"
                  size={24}
                  color={colors.primaryDark}
                />
              </Pressable>
            </View>
            {options && (
              <Choices values={sorts} value={sort} onChange={sortBy} />
            )}
            <Choices values={filters} value={filter} onChange={filterBy} />
            {deleted && (
              <View style={row}>
                <Label muted>Task removed</Label>
                <AnimatedButton
                  label="Undo"
                  variant="ghost"
                  onPress={() => act(restore(deleted).then(() => undo(null)))}
                />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <GlassCard>
            <Label title>{tasks.length ? "No matches" : "A clear list"}</Label>
            <Label muted>
              {tasks.length
                ? "Choose another view or change your search."
                : "Use New task to plan your day."}
            </Label>
          </GlassCard>
        }
        renderItem={({ item: t }) => (
          <GlassCard>
            <View style={[row, { flexWrap: "nowrap" }]}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: t.completed }}
                accessibilityLabel={
                  (t.completed ? "Reopen " : "Complete ") + t.title
                }
                onPress={() => act(toggleCompleted(t.id, !t.completed))}
                hitSlop={8}
              >
                <Ionicons
                  name={t.completed ? "checkmark-circle" : "ellipse-outline"}
                  color={t.completed ? colors.success : colors.primary}
                  size={32}
                />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: fonts.bodyStrong,
                    color: colors.text,
                    fontSize: 18,
                    textDecorationLine: t.completed ? "line-through" : "none",
                  }}
                >
                  {t.title}
                </Text>
                <Label muted>
                  {formatDateLabel(t.date)} · {formatTimeLabel(t.time)}
                </Label>
              </View>
              <View
                style={{
                  backgroundColor: colors.cardSoft,
                  padding: 7,
                  borderRadius: 12,
                  borderLeftWidth: 3,
                  borderColor:
                    colors[(t.priority + "Priority") as "lowPriority"],
                }}
              >
                <Label muted>{t.priority}</Label>
              </View>
            </View>
            {!!(t.category || (t.repeat && t.repeat !== "none")) && (
              <Label muted>
                {[t.category, t.repeat !== "none" && t.repeat]
                  .filter(Boolean)
                  .join(" · ")}
              </Label>
            )}
            {!!t.description && <Label muted>{t.description}</Label>}
            {t.checklist?.map((c, i) => (
              <Pressable
                key={i}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: c.done }}
                onPress={() =>
                  act(
                    update(t.id, {
                      ...t,
                      checklist: t.checklist?.map((v, j) =>
                        i === j ? { ...v, done: !v.done } : v,
                      ),
                    }),
                  )
                }
              >
                <Label>
                  {c.done ? "☑" : "☐"} {c.label}
                </Label>
              </Pressable>
            ))}
            <View
              style={[
                row,
                {
                  justifyContent: "space-between",
                  borderTopWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <AnimatedButton
                variant="ghost"
                label="Edit"
                onPress={() => open({ task: t })}
              />
              <AnimatedButton
                variant="ghost"
                label="Duplicate"
                onPress={() => open({ task: t, copy: true })}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Delete " + t.title}
                style={{ padding: 12 }}
                onPress={() => act(remove(t.id).then(() => undo(t)))}
              >
                <Ionicons
                  name="trash-outline"
                  size={21}
                  color={colors.danger}
                />
              </Pressable>
            </View>
          </GlassCard>
        )}
      />
      <TaskEditorModal
        visible={!!editor}
        editing={!!editor?.task && !editor.copy}
        task={editor?.task}
        onClose={() => open(null)}
        onSubmit={async (input) => {
          if (editor?.task && !editor.copy) await update(editor.task.id, input);
          else {
            await create(input);
            filterBy("All");
            search("");
          }
        }}
      />
    </ScreenContainer>
  );
}
