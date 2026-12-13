const store = require('../../lib/store'), { send, adminOk, unavailable } = require('../../lib/common');
module.exports = async (req, res) => {
  try {
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' }, { Allow: 'GET' });
    if (!(await adminOk(req, res))) return;
    const [contact, subscribe, reservations] = await Promise.all([store.list('contact'), store.list('subscribe'), store.list('reservations')]);
    return send(res, 200, { contact, subscribe, reservations });
  } catch (e) { return unavailable(res, e); }
};
