// Setup check: reports only yes/no flags (no secrets). Safe to delete once everything works.
const store = require('../lib/store'), { send } = require('../lib/common');
module.exports = async (req, res) => {
  const out = { storageConfigured: store.configured(), storageReachable: false, adminKeySet: !!process.env.ADMIN_KEY };
  if (out.storageConfigured) { try { await store.ping(); out.storageReachable = true; } catch {} }
  send(res, 200, out);
};
