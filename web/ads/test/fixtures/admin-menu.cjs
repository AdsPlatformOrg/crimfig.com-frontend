// The real shared admin list, for tests that load a menu file on its own.
const { loadSource } = require('./load-source.cjs');
module.exports = name => name.endsWith('/frame/admin-menu') ? loadSource('../../../shared/ui/frame/admin-menu.ts', { 'lucide-react': new Proxy({}, { get: (_, key) => String(key) }) }) : undefined;
