module.exports = {
  secret:    process.env.JWT_SECRET || 'zhilian_jwt_secret_dev',
  expiresIn: '8h',
};
