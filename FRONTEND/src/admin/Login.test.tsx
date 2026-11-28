/** @format */
// صفحة دخول لوحة التحكم. بيانات وهمية فقط
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { server } from "../mocks/server";
import { API_URL } from "../lib/api";
import Login from "./Login";

const ADMIN = { id: "1", email: "admin@example.com" };

const signIn = async (password: string) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), ADMIN.email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("Login", () => {
  it("signs in and passes the admin to the dashboard", async () => {
    let body: unknown;
    server.use(
      http.post(`${API_URL}/api/auth/login`, async ({ request }) => {
        body = await request.json();
        await delay(50);
        return HttpResponse.json({ admin: ADMIN });
      }),
    );
    const onLogin = vi.fn();
    render(<Login onLogin={onLogin} />);
    await signIn("fake-password-123");

    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    await vi.waitFor(() => expect(onLogin).toHaveBeenCalledWith(ADMIN));
    expect(body).toEqual({
      email: ADMIN.email,
      password: "fake-password-123",
    });
  });

  it("shows the error and lets the admin try again", async () => {
    server.use(
      http.post(`${API_URL}/api/auth/login`, () =>
        HttpResponse.json(
          { message: "Wrong email or password" },
          { status: 401 },
        ),
      ),
    );
    const onLogin = vi.fn();
    render(<Login onLogin={onLogin} />);
    await signIn("wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Wrong email or password",
    );
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(onLogin).not.toHaveBeenCalled();
  });
});
