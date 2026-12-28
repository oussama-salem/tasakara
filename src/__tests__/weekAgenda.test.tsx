import { fireEvent, render } from "@testing-library/react-native";
import { WeekAgenda } from "../components/WeekAgenda";
import { makeTask } from "../services/tasksService";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../context/ThemeContext", () => ({
  useAppTheme: () => ({
    colors: jest.requireActual("../theme").colors,
    fr: false,
  }),
}));

it("moves a chosen weekday across the new year and returns to today", () => {
  const add = jest.fn();
  const viewTasks = jest.fn();
  const item = makeTask(
    {
      title: "Send design notes",
      date: "2027-01-01",
      time: "11:30",
      priority: "high",
    },
    "test",
    1,
  );
  const ui = render(
    <WeekAgenda
      today="2026-12-31"
      tasks={[item]}
      add={add}
      viewTasks={viewTasks}
    />,
  );
  expect(ui.queryByText(item.title)).toBeNull();
  fireEvent.press(ui.getByLabelText("Friday 1 January"));
  fireEvent.press(ui.getByText(item.title));
  expect(viewTasks).toHaveBeenCalledTimes(1);
  fireEvent.press(ui.getByText("+ Plan task"));
  expect(add).toHaveBeenLastCalledWith("2027-01-01");
  fireEvent.press(ui.getByLabelText("Next week"));
  fireEvent.press(ui.getByText("+ Plan task"));
  expect(add).toHaveBeenLastCalledWith("2027-01-08");
  fireEvent.press(ui.getByLabelText("Previous week"));
  expect(ui.getByText(item.title)).toBeTruthy();
  fireEvent.press(ui.getByText("Today"));
  fireEvent.press(ui.getByText("+ Plan task"));
  expect(add).toHaveBeenLastCalledWith("2026-12-31");
});
