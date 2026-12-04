import { describe, expect, it } from "vitest";
import {
  buildTodoItems,
  classifyTodoItem,
  lastActivityAt,
  parseTodoFilter,
  type TodoCandidate,
} from "./todoItems";

const NOW = new Date("2026-12-05T04:00:00.000Z");

function row(
  partial: Partial<TodoCandidate> &
    Pick<TodoCandidate, "id" | "kind" | "status">,
): TodoCandidate {
  return {
    isIncomplete: false,
    lastTimelineAt: new Date("2026-12-04T00:00:00.000Z"),
    updatedAt: new Date("2026-12-04T00:00:00.000Z"),
    createdAt: new Date("2026-11-01T00:00:00.000Z"),
    ...partial,
  };
}

describe("todoItems", () => {
  it("parses filter query", () => {
    expect(parseTodoFilter(undefined)).toBe("all");
    expect(parseTodoFilter("stale")).toBe("stale");
    expect(parseTodoFilter("incomplete")).toBe("incomplete");
    expect(parseTodoFilter("other")).toBe("all");
  });

  it("prefers lastTimelineAt over updatedAt", () => {
    const activity = lastActivityAt({
      lastTimelineAt: new Date("2026-11-01T00:00:00.000Z"),
      updatedAt: new Date("2026-12-01T00:00:00.000Z"),
      createdAt: new Date("2026-10-01T00:00:00.000Z"),
    });
    expect(activity.toISOString()).toBe("2026-11-01T00:00:00.000Z");
  });

  it("falls back to updatedAt when lastTimelineAt is null", () => {
    const activity = lastActivityAt({
      lastTimelineAt: null,
      updatedAt: new Date("2026-11-20T00:00:00.000Z"),
      createdAt: new Date("2026-10-01T00:00:00.000Z"),
    });
    expect(activity.toISOString()).toBe("2026-11-20T00:00:00.000Z");
  });

  it("marks CURRENT/HOT supply stale after 7 days", () => {
    const stale = classifyTodoItem(
      row({
        id: "s1",
        kind: "supply",
        status: "CURRENT",
        lastTimelineAt: new Date("2026-11-20T00:00:00.000Z"),
      }),
      NOW,
    );
    expect(stale?.reasons).toEqual(["stale"]);
    expect(stale?.staleDays).toBeGreaterThanOrEqual(7);

    const hot = classifyTodoItem(
      row({
        id: "s2",
        kind: "supply",
        status: "HOT",
        lastTimelineAt: new Date("2026-11-20T00:00:00.000Z"),
      }),
      NOW,
    );
    expect(hot?.reasons).toEqual(["stale"]);
  });

  it("excludes SOLD/CLOSED from stale rule", () => {
    expect(
      classifyTodoItem(
        row({
          id: "s3",
          kind: "supply",
          status: "SOLD",
          lastTimelineAt: new Date("2026-10-01T00:00:00.000Z"),
        }),
        NOW,
      ),
    ).toBeNull();
    expect(
      classifyTodoItem(
        row({
          id: "s4",
          kind: "supply",
          status: "CLOSED",
          lastTimelineAt: new Date("2026-10-01T00:00:00.000Z"),
        }),
        NOW,
      ),
    ).toBeNull();
  });

  it("marks REAL/GENERAL customer stale; excludes ARCHIVED", () => {
    expect(
      classifyTodoItem(
        row({
          id: "c1",
          kind: "customer",
          status: "REAL",
          lastTimelineAt: new Date("2026-11-20T00:00:00.000Z"),
        }),
        NOW,
      )?.reasons,
    ).toEqual(["stale"]);
    expect(
      classifyTodoItem(
        row({
          id: "c2",
          kind: "customer",
          status: "GENERAL",
          lastTimelineAt: new Date("2026-11-20T00:00:00.000Z"),
        }),
        NOW,
      )?.reasons,
    ).toEqual(["stale"]);
    expect(
      classifyTodoItem(
        row({
          id: "c3",
          kind: "customer",
          status: "ARCHIVED",
          lastTimelineAt: new Date("2026-10-01T00:00:00.000Z"),
        }),
        NOW,
      ),
    ).toBeNull();
  });

  it("does not mark fresh eligible rows as stale", () => {
    expect(
      classifyTodoItem(
        row({
          id: "s5",
          kind: "supply",
          status: "HOT",
          lastTimelineAt: new Date("2026-12-03T00:00:00.000Z"),
        }),
        NOW,
      ),
    ).toBeNull();
  });

  it("lists incomplete regardless of status", () => {
    const soldIncomplete = classifyTodoItem(
      row({
        id: "s6",
        kind: "supply",
        status: "SOLD",
        isIncomplete: true,
        lastTimelineAt: new Date("2026-12-04T00:00:00.000Z"),
      }),
      NOW,
    );
    expect(soldIncomplete?.reasons).toEqual(["incomplete"]);
  });

  it("can be both stale and incomplete", () => {
    const both = classifyTodoItem(
      row({
        id: "s7",
        kind: "supply",
        status: "CURRENT",
        isIncomplete: true,
        lastTimelineAt: new Date("2026-11-01T00:00:00.000Z"),
      }),
      NOW,
    );
    expect(both?.reasons).toEqual(["stale", "incomplete"]);
  });

  it("filters and sorts oldest activity first", () => {
    const items = buildTodoItems(
      [
        row({
          id: "newer",
          kind: "supply",
          status: "HOT",
          lastTimelineAt: new Date("2026-11-25T00:00:00.000Z"),
        }),
        row({
          id: "older",
          kind: "customer",
          status: "REAL",
          lastTimelineAt: new Date("2026-11-10T00:00:00.000Z"),
        }),
        row({
          id: "fresh-incomplete",
          kind: "supply",
          status: "SOLD",
          isIncomplete: true,
          lastTimelineAt: new Date("2026-12-04T00:00:00.000Z"),
        }),
      ],
      { now: NOW, filter: "stale" },
    );
    expect(items.map((i) => i.id)).toEqual(["older", "newer"]);
  });
});
