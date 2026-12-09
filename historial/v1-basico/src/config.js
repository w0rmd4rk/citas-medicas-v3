require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  jwtSecret: process.env.JWT_SECRET || 'change_this_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30m',
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  workStartHour: parseInt(process.env.WORK_START_HOUR || '9', 10),
  workEndHour: parseInt(process.env.WORK_END_HOUR || '17', 10),
};
