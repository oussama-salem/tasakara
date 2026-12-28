import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { TaskEditorModal } from "../components/TaskEditorModal";

jest.mock("../context/ThemeContext", () => ({
  useAppTheme: () => ({
    colors: jest.requireActual("../theme").colors,
    reduced: true,
    fr: false,
    haptics: false,
  }),
}));
jest.mock("../hooks/useUserSettings", () => ({
  useUserSettings: () => ({
    settings: { defaultPriority: "high", remindersEnabled: false },
  }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 12, bottom: 10, left: 0, right: 0 }),
}));
jest.mock("@react-native-community/datetimepicker", () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));
describe("task editor", () => {
  it("rejects blank titles inside the sheet", async () => {
    const submit = jest.fn();
    const ui = render(
      <TaskEditorModal visible onSubmit={submit} onClose={jest.fn()} />,
    );
    fireEvent.press(ui.getByLabelText("Add task"));
    expect(await ui.findByText("Task title is too short.")).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
  });
  it("submits once and respects the default priority", async () => {
    const submit = jest.fn(() => new Promise(() => {}));
    const ui = render(
      <TaskEditorModal visible onSubmit={submit} onClose={jest.fn()} />,
    );
    fireEvent.changeText(ui.getByLabelText("Title"), "Wash dishes");
    const button = ui.getByLabelText("Add task");
    fireEvent.press(button);
    fireEvent.press(button);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Wash dishes", priority: "high" }),
    );
  });
  it("builds defaults on each opening even across midnight", async () => {
    const now = jest
      .spyOn(Date, "now")
      .mockReturnValue(new Date(2026, 11, 31, 8).getTime());
    try {
      const props = { onSubmit: jest.fn(), onClose: jest.fn() };
      const ui = render(<TaskEditorModal visible {...props} />);
      fireEvent.changeText(ui.getByLabelText("Title"), "Old");
      ui.rerender(<TaskEditorModal visible={false} {...props} />);
      now.mockReturnValue(new Date(2026, 11, 31, 23, 45).getTime());
      ui.rerender(<TaskEditorModal visible {...props} />);
      expect(ui.getByLabelText("Title").props.value).toBe("");
      fireEvent.changeText(ui.getByLabelText("Title"), "Fresh");
      fireEvent.press(ui.getByLabelText("Add task"));
      await waitFor(() =>
        expect(props.onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({ date: "2027-01-01", time: "00:45" }),
        ),
      );
    } finally {
      now.mockRestore();
    }
  });
});

it("keeps the selected agenda date in a new task", async () => {
  const submit = jest.fn();
  const ui = render(
    <TaskEditorModal
      visible
      initialDate="2027-01-04"
      onSubmit={submit}
      onClose={jest.fn()}
    />,
  );
  fireEvent.changeText(ui.getByLabelText("Title"), "Prepare meeting notes");
  fireEvent.press(ui.getByLabelText("Add task"));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ date: "2027-01-04" }),
    ),
  );
});
