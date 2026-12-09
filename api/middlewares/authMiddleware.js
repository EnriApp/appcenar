import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { CatalogModel } from '../models/CatalogModel.js';
import { UserModel } from '../models/UserModel.js';

export async function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Unauthorized: Missing or invalid authorization header.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ message: 'Unauthorized: Token is required.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    const userRow = await UserModel.findById(String(decoded.sub));

    if (!userRow || !userRow.isActive) {
      res.status(401).json({ message: 'Unauthorized: Account is inactive or does not exist.' });
      return;
    }

    const commerce =
      userRow.roleName === 'Commerce' ? await CatalogModel.findCommerceByUserId(userRow.id) : null;

    req.user = {
      id: userRow.id,
      userName: userRow.userName,
      email: userRow.email,
      role: userRow.roleName,
      isDefaultAdmin: Boolean(userRow.isDefaultAdmin),
      commerceId: commerce ? commerce.id : undefined,
    };

    next();
  } catch {
    res.status(401).json({ message: 'Unauthorized: Invalid or expired token.' });
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ message: 'Forbidden: Insufficient role permissions.' });
      return;
    }

    next();
  };
}
