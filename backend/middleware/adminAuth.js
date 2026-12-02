/**
 * Middleware to protect admin-only routes using the existing x-admin-key header mechanism.
 */
const adminAuth = (req, res, next) => {
  const adminKey = req.headers['x-admin-key'];
  const secretKey = process.env.ADMIN_SECRET_KEY;

  if (!secretKey) {
    console.error('Server configuration error: ADMIN_SECRET_KEY is not defined in environment.');
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Server authentication configuration error.',
    });
  }

  if (!adminKey || adminKey !== secretKey) {
    return res.status(401).json({
      success: false,
      data: null,
      message: 'Unauthorized access. Invalid or missing admin key.',
    });
  }

  return next();
};

module.exports = adminAuth;
