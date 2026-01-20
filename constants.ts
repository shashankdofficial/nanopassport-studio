import { PassportStandard, PaperSize, ColorOption } from './types';

export const PASSPORT_STANDARDS: PassportStandard[] = [
  { id: 'us', country: 'United States', width: 51, height: 51, description: '2x2 inches (Visa/Passport)' },
  { id: 'uk', country: 'United Kingdom', width: 35, height: 45, description: 'Standard European Size' },
  { id: 'eu', country: 'Schengen (EU)', width: 35, height: 45, description: 'Common EU Visa Standard' },
  { id: 'in', country: 'India', width: 35, height: 45, description: 'Indian Passport Size' },
  { id: 'cn', country: 'China', width: 33, height: 48, description: 'Chinese Visa' },
  { id: 'jp', country: 'Japan', width: 35, height: 45, description: 'Certificate/Resume' },
];

export const PAPER_SIZES: PaperSize[] = [
  { id: 'single', name: 'Single Photo (Digital)', width: 0, height: 0 },
  { id: '4r', name: '4R (4 x 6 inch)', width: 101.6, height: 152.4 },
  { id: 'a4', name: 'A4 (210 x 297 mm)', width: 210, height: 297 },
  { id: 'letter', name: 'US Letter (8.5 x 11 in)', width: 215.9, height: 279.4 },
  { id: 'a3', name: 'A3 (297 x 420 mm)', width: 297, height: 420 },
];

export const BACKGROUND_COLORS: ColorOption[] = [
  { id: 'white', hex: '#FFFFFF', name: 'White' },
  { id: 'blue', hex: '#4287f5', name: 'Blue' },
  { id: 'grey', hex: '#e2e8f0', name: 'Light Grey' },
  { id: 'red', hex: '#ef4444', name: 'Red' },
];

export const MODEL_NAME = 'gemini-2.5-flash-image'; // Nano Banana equivalent
