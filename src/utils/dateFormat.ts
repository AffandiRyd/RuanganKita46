const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const INDONESIAN_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;

export const parseLocalDate = (dateStr: string): Date | null => {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day);
};

export const getIndonesianDayName = (dateStr: string): string => {
  const dt = parseLocalDate(dateStr);
  if (!dt) return '-';
  return DAYS_ID[dt.getDay()];
};

export const formatIndonesianDate = (dateStr: string): string => {
  const dt = parseLocalDate(dateStr);
  if (!dt) return dateStr;
  return `${String(dt.getDate()).padStart(2, '0')} ${MONTHS_ID[dt.getMonth()]} ${dt.getFullYear()}`;
};

export const formatIndonesianDayDate = (dateStr: string): string => {
  const dt = parseLocalDate(dateStr);
  if (!dt) return dateStr;
  return `${DAYS_ID[dt.getDay()]}, ${String(dt.getDate()).padStart(2, '0')} ${MONTHS_ID[dt.getMonth()]} ${dt.getFullYear()}`;
};
