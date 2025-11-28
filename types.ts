
export enum AppMode {
  CHAT = 'CHAT',
  OCR = 'OCR'
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  isError?: boolean;
  timestamp: number;
  sources?: Array<{
    title?: string;
    uri: string;
  }>;
}

export interface BilingualConfig {
  enabled: boolean;
  font: string;
  layout: 'original_first' | 'translation_first'; // "Ngôn ngữ gốc" vs "Ngôn ngữ đích" order
  targetColor: string;
  targetStyle: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
  };
}

export interface DocumentState {
  file: File | null;
  previewUrl: string | null;
  isProcessing: boolean;
  result: string | null;
  targetLanguage: string;
  preserveStructure: boolean;
  bilingualConfig: BilingualConfig;
  error: string | null;
}

export enum TargetLanguage {
  ORIGINAL = 'Ngôn ngữ gốc',
  VIETNAMESE = 'Tiếng Việt',
  ENGLISH = 'Tiếng Anh',
  JAPANESE = 'Tiếng Nhật',
  KOREAN = 'Tiếng Hàn',
  CHINESE = 'Tiếng Trung',
  FRENCH = 'Tiếng Pháp',
  SPANISH = 'Tiếng Tây Ban Nha',
  GERMAN = 'Tiếng Đức',
  LAO = 'Tiếng Lào',
  CAMBODIAN = 'Tiếng Campuchia',
  FILIPINO = 'Tiếng Philippines',
  THAI = 'Tiếng Thái'
}
