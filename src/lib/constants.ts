// Select Options
export const SELECT_OPTIONS = [
  {
    key: '1',
    value: 'all',
    label: 'Tất cả',
  },
  {
    key: '2',
    value: 'day',
    label: 'Ngày',
  },
  {
    key: '3',
    value: 'week',
    label: 'Tuần',
  },
  {
    key: '5',
    value: 'hour',
    label: 'Giờ',
  },
] as const;

// Storage Keys
export const STORAGE_KEYS = {
  DEM_NGAY_RA_QUAN_TARGET_DATE: 'demNgayRaQuanTargetDate',
  DEM_NGAY_RA_QUAN_PRESETS: 'demNgayRaQuanPresets',
} as const;

// Date Formats
export const DATE_FORMATS = {
  DISPLAY: 'DD-MM-YYYY',
  STORAGE: 'YYYY-MM-DD',
  INPUT: 'DD/MM/YYYY',
} as const;

// Files that must not be offered as the CV: one was published by mistake and removed, the other is
// a near-empty placeholder with personal details. Firestore and hosting environment variables may
// still point to them, so treat them as "no CV". Give a new CV a different file name.
const MISTAKEN_CV_FILE = 'tuanpc - VMTD 2026.pdf';
const DEFAULT_CV_FILE_NAME = 'cv-tuanpc.pdf';
const RETIRED_CV_FILES = [MISTAKEN_CV_FILE, 'cv-tuanpc.pdf'];

const isRetiredCv = (url: string) =>
  RETIRED_CV_FILES.includes(url.replace(/%20/g, ' ').split(/[?#]/)[0].split('/').pop() ?? '');

export const withoutRetiredCv = <T extends { CV_URL: string; CV_FILE_NAME: string }>(constants: T): T => ({
  ...constants,
  CV_URL: isRetiredCv(constants.CV_URL) ? '' : constants.CV_URL,
  CV_FILE_NAME: constants.CV_FILE_NAME === MISTAKEN_CV_FILE ? DEFAULT_CV_FILE_NAME : constants.CV_FILE_NAME,
});

// Environment Variables
export const ENV_VARS = withoutRetiredCv({
  PROFILE_GITHUB_URL: import.meta.env.VITE_PROFILE_GITHUB_URL || '',
  PROFILE_FB_URL: import.meta.env.VITE_PROFILE_FB_URL || '',
  CONTACT_EMAIL: import.meta.env.VITE_CONTACT_EMAIL || '', // Để trống thì nút "Gửi email" bị ẩn
  CV_URL: import.meta.env.VITE_CV_URL || '', // Để trống thì nút "Xem CV" bị ẩn
  CV_FILE_NAME: import.meta.env.VITE_CV_FILE_NAME || DEFAULT_CV_FILE_NAME,
  SITE_URL: import.meta.env.VITE_SITE_URL || '',
  OG_IMAGE_URL: import.meta.env.VITE_OG_IMAGE_URL || '',
  // Stats configuration
  STAT_START_YEAR: '2022', // Năm bắt đầu làm việc
  STAT_PROJECTS_AUTO: 'true', // Auto count từ projects
  STAT_PROJECTS_VALUE: '10+', // Manual value khi không auto
  STAT_TECHNOLOGIES_AUTO: 'true', // Auto count từ unique tags
  STAT_TECHNOLOGIES_VALUE: '15+', // Manual value khi không auto
  STAT_STATUS_VALUE: 'Active', // Manual value
} as const);

// Date Calculation Constants
export const DATE_CALCULATION = {
  SECONDS_PER_MINUTE: 60,
  SECONDS_PER_HOUR: 3600,
} as const;

// The stored profile links may lack the domain (such as "/tuanpc1902"), which would open a missing page here
export const absoluteUrlOr = (url: string | undefined, fallback: string): string =>
  url && /^https?:\/\//i.test(url) ? url : fallback;
