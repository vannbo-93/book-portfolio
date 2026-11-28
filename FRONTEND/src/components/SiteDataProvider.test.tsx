/** @format */
// تحميل محتوى الموقع: الحالات الثلاث (تحميل، نجاح، خطأ) وزر "حاول مجددًا"
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../mocks/server";
import { API_URL } from "../lib/api";
import { useSiteData } from "../data/siteData";
import SiteDataProvider from "./SiteDataProvider";

// مكوّن صغير يعرض ما وصل من المحتوى
const BookTitles = () => {
  const { books } = useSiteData();
  return (
    <ul>
      {books.map((b) => (
        <li key={b.slug}>{b.title}</li>
      ))}
    </ul>
  );
};

const renderProvider = () =>
  render(
    <SiteDataProvider>
      <BookTitles />
    </SiteDataProvider>,
  );

const failBooks = () =>
  server.use(
    http.get(`${API_URL}/api/books`, () =>
      HttpResponse.json({ message: "Server error" }, { status: 500 }),
    ),
  );

afterEach(() => vi.useRealTimers());

describe("SiteDataProvider", () => {
  it("shows the brand while loading, then the site", async () => {
    renderProvider();
    expect(screen.getByText("USSAIN")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    expect(await screen.findByText("Blue Journal")).toBeInTheDocument();
    expect(screen.queryByText("No Cover")).not.toBeInTheDocument();
  });

  it("tells the visitor it is still loading after 3 seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // خادم بطيء جدًا (مثل الخادم المجاني وهو يستيقظ): لا يرد أبدًا في هذا الاختبار
    server.use(http.get(`${API_URL}/api/books`, () => new Promise(() => {})));
    renderProvider();

    act(() => vi.advanceTimersByTime(2900));
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });

  it("shows an error with a retry button, and retrying loads the site", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    failBooks();
    renderProvider();

    expect(
      await screen.findByText("Couldn’t load the site"),
    ).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();

    // الخادم عاد للعمل
    server.resetHandlers();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /try again/i }));

    expect(await screen.findByText("Blue Journal")).toBeInTheDocument();
    expect(
      screen.queryByText("Couldn’t load the site"),
    ).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it("shows the error again if the retry also fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failBooks();
    renderProvider();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /try again/i }));
    expect(
      await screen.findByRole("button", { name: /try again/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Blue Journal")).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
