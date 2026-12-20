import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { signup, login, getCurrentUser } from "../services/auth.service.js";
import type { AuthRequest } from "../middleware/authenticateToken.js";

export async function loginController(req: Request, res: Response) {
  const { username, password } = req.body;
  try {
    if (!username || !password) {
      return res.status(400).json({ message: "Invalid data sent." });
    }

    const user = await login(username, password);

    const accessToken = jwt.sign(
      { userId: user.id, username: user.username },
      process.env.ACCESS_TOKEN_SECRET!,
      { expiresIn: "1d" },
    );

    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json(user);
  } catch (err) {
    return sendAuthError(res, err);
  }
}

// Services throw plain { status, message } objects for expected failures
// (wrong password, email in use); anything else is an unexpected 500.
function sendAuthError(res: Response, err: unknown) {
  if (
    typeof err === "object" &&
    err !== null &&
    "status" in err &&
    "message" in err
  ) {
    const { status, message } = err as { status: number; message: string };
    return res.status(status).json({ message });
  }

  console.error(err);
  return res.status(500).json({ message: "Internal server error." });
}

export async function signupController(req: Request, res: Response) {
  const { email, username, password } = req.body;
  try {
    if (!username || !email || !password) {
      return res.status(400).json({ message: "Invalid data sent." });
    }
    const result = await signup(username, email, password);

    return res.status(201).json(result);
  } catch (err) {
    return sendAuthError(res, err);
  }
}

export async function logoutController(req: Request, res: Response) {
  res.clearCookie("accessToken");

  return res.status(200).json({ message: "Logged out successfully." });
}

export async function getCurrentUserController(
  req: AuthRequest,
  res: Response,
) {
  const user = await getCurrentUser(req.user!.userId);

  return res.json(user);
}
