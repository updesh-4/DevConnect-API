import { prisma } from '../db/prisma.js';
import { hashPassword, verifyPassword, signToken } from '../utils/auth.js';
import { AppError, AuthError, ValidationError } from '../utils/errors.js';

/** Business logic for accounts & authentication. */
export class UserService {
  async register({ username, email, password }) {
    if (!username || !email || !password) throw new ValidationError('username, email, password are required');
    if (password.length < 6) throw new ValidationError('password must be at least 6 characters');

    const exists = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
    if (exists) throw new AppError('username or email already in use', 409);

    const user = await prisma.user.create({
      data: { username, email, password: await hashPassword(password) },
    });
    return this._withToken(user);
  }

  async login({ email, password }) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new AuthError('invalid credentials');
    const ok = await verifyPassword(password, user.password);
    if (!ok) throw new AuthError('invalid credentials');
    return this._withToken(user);
  }

  _withToken(user) {
    const safe = { id: user.id, username: user.username, email: user.email, createdAt: user.createdAt };
    return { user: safe, token: signToken({ id: user.id, username: user.username }) };
  }
}

export const userService = new UserService();
