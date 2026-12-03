import { describe, expect, it } from "vitest";
import { friendlyAuthError } from "./authErrors";

describe("friendlyAuthError", () => {
  it("maps invalid credentials", () => {
    const result = friendlyAuthError("Invalid login credentials");
    expect(result.message).toContain("Wrong email or password");
    expect(result.code).toBeNull();
  });

  it("maps unconfirmed email", () => {
    const result = friendlyAuthError("Email not confirmed");
    expect(result.code).toBe("email_not_confirmed");
    expect(result.message).toContain("Confirm your email");
  });

  it("maps a network failure to a readable message", () => {
    const result = friendlyAuthError("Failed to fetch");
    expect(result.message).toContain("Can't reach the Trackit server");
    expect(result.message).toContain("internet connection");
  });

  it("passes through unknown errors", () => {
    expect(friendlyAuthError("Something unusual").message).toBe("Something unusual");
  });
});
