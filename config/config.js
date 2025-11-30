require('dotenv').config();

const config = {
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/team-activity-monitor',
  },
  jwt: {
    secret: process.env.JWT_SECRET,
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
  },
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development',
  },
};

const validateConfig = () => {
  const errors = [];

  if (!config.mongodb.uri) errors.push('MONGODB_URI is required');
  if (!config.jwt.secret) errors.push('JWT_SECRET is required');
  if (!config.openai.apiKey) errors.push('OPENAI_API_KEY is required');

  if (errors.length > 0) {
    console.error('Configuration errors:');
    errors.forEach(error => console.error(`  - ${error}`));
    console.error('\nPlease check your .env file and ensure all required variables are set.');
    return false;
  }

  return true;
};

module.exports = { config, validateConfig };

