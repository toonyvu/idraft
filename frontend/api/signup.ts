export async function signup(
  email: string,
  password: string,
  username: string,
) {
  const result = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/signup`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, username }),
  });

  const data = await result.json().catch(() => ({}));

  if (!result.ok) {
    throw new Error(data.message || "Sign up failed. Please try again.");
  }

  return data;
}
