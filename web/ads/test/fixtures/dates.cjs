// The real shared dates for tests with their own loader. Returns undefined for any other import.
const { loadSource } = require('./load-source.cjs');

const LocalizationProvider = { useLanguage: () => ({ locale: 'en' }) };

module.exports = id => {
  if (id.endsWith('/localization/LocalizationProvider')) return LocalizationProvider;
  if (/\/ui\/datetime\/(DateTime|dates)$/.test(id)) {
    return loadSource('../../../shared/ui/datetime/' + (id.endsWith('DateTime') ? 'DateTime.tsx' : 'dates.ts'), { LocalizationProvider });
  }
};
