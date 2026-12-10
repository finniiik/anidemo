import type { User } from "@/utils/catalogLogic";

export const USER_KEY = "pr_de_api_user";
export function loadUser(): User | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
    if (
      !value ||
      typeof value !== "object" ||
      !("id" in value) ||
      !("login" in value) ||
      !("fullName" in value) ||
      !("role" in value)
    )
      return null;
    if (
      typeof value.id !== "number" ||
      !Number.isSafeInteger(value.id) ||
      value.id < 1 ||
      typeof value.login !== "string" ||
      typeof value.fullName !== "string" ||
      !["client", "manager", "admin"].includes(String(value.role))
    )
      return null;
    return value as User;
  } catch {
    return null;
  }
}
export function saveUser(user: User | null) {
  if (user)
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({ id: user.id, login: user.login, fullName: user.fullName, role: user.role }),
    );
  else localStorage.removeItem(USER_KEY);
}
