// One place for the site origin. Set SITE_ORIGIN when deploying,
// e.g. SITE_ORIGIN=https://nonprofit-star.example npm run build
export const SITE_ORIGIN = (process.env.SITE_ORIGIN || 'http://localhost:8787').replace(/\/$/, '');
export const SITE_NAME = 'Nonprofit Star';
export const PORT = Number(process.env.PORT || 8787);
export const IRS_TEOS = 'https://apps.irs.gov/app/eos/';
// Short tax note from the business plan.
export const TAX_NOTE = 'From tax year 2026, people who take the standard deduction can deduct up to $1,000 in cash gifts to qualifying charities ($2,000 for married couples filing jointly). Gifts to donor-advised funds and supporting organizations do not qualify for this deduction. Itemizers deduct as before, above a floor of 0.5% of income. This is general information, not tax advice.';
