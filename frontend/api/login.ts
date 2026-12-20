export async function login(username: string, password: string) {
  const result = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, password }),
  });

  const data = await result.json().catch(() => ({}));

  if (!result.ok) {
    throw new Error(data.message || "Sign in failed. Please try again.");
  }

  return data;
}
