const store = require('../../../lib/store'), { send, adminOk } = require('../../../lib/common');
module.exports = async (req, res) => {
  try {
    if (req.method !== 'DELETE') return send(res, 405, { error: 'Method not allowed' }, { Allow: 'DELETE' });
    if (!(await adminOk(req, res))) return;
    const { collection, id } = req.query || {};
    if (!/^(contact|subscribe|reservations)$/.test(collection || '') || !/^[a-z0-9]{1,20}$/.test(id || '')) return send(res, 404, { error: 'Not found' });
    return send(res, (await store.remove(collection, id)) ? 200 : 404, { ok: true });
  } catch { return send(res, 503, { error: 'Something went wrong. Please try again later.' }); }
};
