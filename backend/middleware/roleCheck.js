/**
 * 角色权限中间件 - 确保用户只能访问所属角色的 API
 * 用法：router.get('/xxx', auth, roleCheck('student'), handler)
 */
const roleCheck = (allowedRoles) => {
  // 支持 string 或 array
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ code: 40101, message: '未认证，请先登录' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        code: 40301,
        message: `权限不足：当前角色(${req.user.role})无权访问此接口，需要角色(${roles.join('/')})`,
      });
    }
    next();
  };
};

module.exports = roleCheck;