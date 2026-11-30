/** @format */
// نموذج التواصل: ما يراه الزائر وما يصل إلى الخادم
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { server } from "../mocks/server";
import { API_URL } from "../lib/api";
import { renderWithSite } from "../test/render";
import Contact from "./Contact";

const fill = async (topic: string) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Name"), "Jane Smith");
  await user.type(screen.getByLabelText("Email"), "jane@example.com");
  await user.selectOptions(screen.getByLabelText("Topic"), topic);
  await user.type(screen.getByLabelText("Your message"), "Hello there");
  return user;
};

describe("Contact form", () => {
  it("lists the services as topics, then the general question", async () => {
    await renderWithSite(<Contact />);
    const options = screen
      .getAllByRole("option")
      .map((o) => o.textContent)
      .filter((t) => t !== "Select topic");
    expect(options.slice(0, 2)).toEqual(["Book cover", "General question"]);
  });

  it("asks the optional project questions only for a project topic", async () => {
    await renderWithSite(<Contact />);
    const user = userEvent.setup();
    const topic = screen.getByLabelText("Topic");

    await user.selectOptions(topic, "Book cover");
    expect(await screen.findByLabelText("Format")).toBeInTheDocument();

    await user.selectOptions(topic, "General question");
    await expect
      .poll(() => screen.queryByLabelText("Format"))
      .not.toBeInTheDocument();
  });

  it("hides the bot trap from visitors, the keyboard, screen readers and autofill", async () => {
    const { container } = await renderWithSite(<Contact />);
    const trap = container.querySelector('input[name="website"]')!;
    // زائر حقيقي لا يصل إليه أبدًا، فلا تُرمى رسالته بالخطأ كأنها من برنامج آلي
    expect(trap).toHaveAttribute("tabindex", "-1"); // لا يصله زر Tab
    expect(trap).toHaveAttribute("aria-hidden", "true"); // قارئ الشاشة لا يقرؤه
    expect(trap).toHaveAttribute("autocomplete", "off"); // المتصفح لا يملؤه تلقائيًا
    expect(trap).not.toHaveAttribute("required");
    // ليس حقلًا ظاهرًا في النموذج: لا عنوان له
    expect(screen.queryByRole("textbox", { name: /website/i })).toBeNull();
  });

  it("sends the message, thanks the visitor and clears the form", async () => {
    let sent: Record<string, string> | undefined;
    server.use(
      http.post(`${API_URL}/api/contact`, async ({ request }) => {
        sent = (await request.json()) as Record<string, string>;
        return HttpResponse.json({ ok: true }, { status: 201 });
      }),
    );
    await renderWithSite(<Contact />);
    const user = await fill("Book cover");
    await user.selectOptions(screen.getByLabelText("Format"), "Ebook");
    await user.click(screen.getByRole("button", { name: /submit/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "your message was sent",
    );
    expect(sent).toMatchObject({
      name: "Jane Smith",
      email: "jane@example.com",
      topic: "Book cover",
      format: "Ebook",
      message: "Hello there",
      website: "", // فخ البرامج الآلية يبقى فارغًا عند الزائر الحقيقي
    });
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByLabelText("Your message")).toHaveValue("");
  });

  it("disables the button while sending, so the message is not sent twice", async () => {
    let calls = 0;
    server.use(
      http.post(`${API_URL}/api/contact`, async () => {
        calls++;
        await delay(200);
        return HttpResponse.json({ ok: true }, { status: 201 });
      }),
    );
    await renderWithSite(<Contact />);
    const user = await fill("General question");
    await user.click(screen.getByRole("button", { name: /submit/i }));

    const button = screen.getByRole("button", { name: /sending/i });
    expect(button).toBeDisabled();
    await user.click(button);
    await screen.findByRole("status");
    expect(calls).toBe(1);
  });

  it("shows the server's reason and the email address when sending fails", async () => {
    server.use(
      http.post(`${API_URL}/api/contact`, () =>
        HttpResponse.json(
          { message: "Too many messages, try again later" },
          { status: 429 },
        ),
      ),
    );
    await renderWithSite(<Contact />);
    const user = await fill("General question");
    await user.click(screen.getByRole("button", { name: /submit/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Too many messages, try again later");
    expect(
      screen.getByRole("link", { name: "hello@example.com" }),
    ).toHaveAttribute("href", "mailto:hello@example.com");
    // ما كتبه الزائر لا يضيع
    expect(screen.getByLabelText("Your message")).toHaveValue("Hello there");
  });
});
