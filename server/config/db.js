import dns from 'dns';
import mongoose from 'mongoose';
import { env } from './env.js';

const PUBLIC_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

// mongodb+srv:// URIs need a DNS SRV lookup. On some machines (notably Windows
// behind a VPN or virtual adapter) Node's resolver fails that lookup even
// though the OS resolves the name fine.
function isSrvLookupError(err) {
  const text = `${err?.message ?? ''} ${err?.cause?.message ?? ''}`;
  return /querySrv|querytxt|ESERVFAIL|ECONNREFUSED.*_mongodb/i.test(text);
}

export async function connectDB(uri = env.mongoUri) {
  if (!uri) throw new Error('MONGODB_URI is not set');

  mongoose.set('strictQuery', true);

  // Explicit DNS servers always win.
  if (uri.startsWith('mongodb+srv://') && env.mongoDnsServers.length) {
    dns.setServers(env.mongoDnsServers);
  }

  try {
    await mongoose.connect(uri);
  } catch (err) {
    // Try the system resolver first (some networks, like many campus networks,
    // block public DNS). Only fall back to public resolvers if the SRV lookup
    // itself failed and no servers were configured.
    if (!uri.startsWith('mongodb+srv://') || env.mongoDnsServers.length || !isSrvLookupError(err)) {
      throw err;
    }
    console.warn(
      `MongoDB SRV lookup failed with the system DNS resolver (${err.message}). ` +
        `Retrying with public DNS (${PUBLIC_DNS_SERVERS.join(', ')}). ` +
        'Set MONGODB_DNS_SERVERS to choose specific servers.'
    );
    dns.setServers(PUBLIC_DNS_SERVERS);
    await mongoose.connect(uri);
  }

  if (!env.isTest) console.log('MongoDB connected');
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
