export enum AppStep {
  API_KEY = 'API_KEY',
  UPLOAD = 'UPLOAD',
  CROP = 'CROP',
  PROCESSING = 'PROCESSING',
  EDITOR = 'EDITOR',
  DOWNLOAD = 'DOWNLOAD'
}

export interface Dimension {
  width: number; // mm
  height: number; // mm
  label: string;
}

export interface PassportStandard {
  id: string;
  country: string;
  width: number; // mm
  height: number; // mm
  description: string;
}

export interface PaperSize {
  id: string;
  name: string;
  width: number; // mm
  height: number; // mm
}

export interface ColorOption {
  id: string;
  hex: string;
  name: string;
}

export interface ProcessedResult {
  originalUrl: string;
  processedUrl: string;
}