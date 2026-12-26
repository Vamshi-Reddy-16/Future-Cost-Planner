let connection = { status: 'disabled', models: null, error: null };

export async function connectDatabase({ uri = process.env.MONGODB_URI } = {}) {
  if (!uri) return connection;
  try {
    const mongoose = await import('mongoose');
    await mongoose.default.connect(uri, { serverSelectionTimeoutMS: 3000, maxPoolSize: 10 });
    connection = { status: 'connected', models: (await import('./models.js')).createModels(mongoose.default), error: null };
  } catch (error) {
    connection = { status: 'unavailable', models: null, error: 'Database connection unavailable' };
  }
  return connection;
}

export function databaseStatus() { return { status: connection.status, available: connection.status === 'connected' }; }
export function getDatabaseModels() { return connection.models; }

export async function disconnectDatabase() {
  if (connection.models) {
    const mongoose = await import('mongoose');
    await mongoose.default.disconnect();
  }
  connection = { status: 'disabled', models: null, error: null };
}
