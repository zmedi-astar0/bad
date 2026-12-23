import jwt from 'jsonwebtoken';
import cookie from 'cookie';
import { unauthorized } from '../utils/errors.js';

export const COOKIE = 'ls_token';
const MAX_AGE_SEC = 14 * 24 * 3600;

export function createTokens(config) {
  return {
    issue: (userId) => jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: MAX_AGE_SEC, algorithm: 'HS256' }),
    verify(token) {
      try { return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }).sub; } catch { return null; }
    },
    setCookie(res, token) {
      res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, maxAge: MAX_AGE_SEC * 1000, path: '/' });
    },
    clearCookie: (res) => res.clearCookie(COOKIE, { path: '/' }),
    fromCookieHeader(header) {
      const t = cookie.parse(header || '')[COOKIE];
      return t ? this.verify(t) : null;
    },
  };
}

export function requireAuth(tokens, repo) {
  return async (req, res, next) => {
    try {
      const userId = tokens.verify(req.cookies?.[COOKIE]);
      if (!userId) throw unauthorized();
      const profile = await repo.getProfile(userId);
      if (!profile) { tokens.clearCookie(res); throw unauthorized(); }
      req.userId = userId;
      req.profile = profile;
      next();
    } catch (e) { next(e); }
  };
}
