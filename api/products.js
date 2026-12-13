const { send, PRODUCTS } = require('../lib/common');
module.exports = (req, res) => req.method !== 'GET' ? send(res, 405, { error: 'Method not allowed' }, { Allow: 'GET' }) : send(res, 200, PRODUCTS, { 'Cache-Control': 'public, max-age=300' });
