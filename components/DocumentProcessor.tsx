import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, RefreshCw, CheckCircle, AlertCircle, FileDown, Printer, Play, Info, Settings, Type, Bold, Italic, Underline } from 'lucide-react';
import { processDocumentOCR } from '../services/geminiService';
import { DocumentState, TargetLanguage } from '../types';
import { SUPPORTED_FILE_TYPES } from '../constants';

const COLORS = [
  { name: 'Red', value: '#dc2626' },
  { name: 'Yellow', value: '#ca8a04' },
  { name: 'Green', value: '#16a34a' },
  { name: 'Blue', value: '#2563eb' },
  { name: 'Black', value: '#000000' },
  { name: 'White', value: '#ffffff' },
];

const FONTS = [
  'Inter',
  'Helvetica',
  'Arial',
  'Times New Roman',
  'Courier New'
];

export const DocumentProcessor: React.FC = () => {
  const [docState, setDocState] = useState<DocumentState>({
    file: null,
    previewUrl: null,
    isProcessing: false,
    result: null,
    targetLanguage: TargetLanguage.ORIGINAL,
    preserveStructure: true,
    bilingualConfig: {
      enabled: false,
      font: 'Helvetica',
      layout: 'original_first',
      targetColor: '#2563eb', // Default Blue
      targetStyle: {
        bold: false,
        italic: false,
        underline: false
      }
    },
    error: null
  });

  const [showBilingualSettings, setShowBilingualSettings] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setShowBilingualSettings(false);
      }
    };
    if (showBilingualSettings) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showBilingualSettings]);

  const processFileSelection = (file: File) => {
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
    
    setDocState(prev => ({
      ...prev,
      file: file,
      previewUrl: previewUrl,
      result: null, // Reset previous result
      error: null
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFileSelection(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleProcess = async () => {
    if (!docState.file) return;

    setDocState(prev => ({ ...prev, isProcessing: true, error: null }));

    try {
      const text = await processDocumentOCR(
        docState.file,
        docState.targetLanguage,
        docState.preserveStructure,
        docState.bilingualConfig
      );
      setDocState(prev => ({ ...prev, isProcessing: false, result: text }));
    } catch (err: any) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : String(err);
      setDocState(prev => ({ 
        ...prev, 
        isProcessing: false, 
        error: `Error: ${errorMessage}. Please check API Key or file format.`
      }));
    }
  };

  const handleDownloadDoc = () => {
    if (!docState.result) return;
    
    // Create a simple HTML document structure compatible with Word
    const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Export Document</title></head><body>";
    const footer = "</body></html>";
    const sourceHTML = header + docState.result + footer;
    
    const blob = new Blob(['\ufeff', sourceHTML], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.doc';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    if (!docState.result) return;
    
    const printWindow = window.open('', '_blank', 'height=650,width=900');
    if (printWindow) {
        printWindow.document.write(`
            <html>
            <head>
                <title>Document</title>
                <style>
                    body { font-family: 'Inter', sans-serif; padding: 40px; color: #333; max-width: 800px; margin: 0 auto; }
                    table { border-collapse: collapse; width: 100%; margin-bottom: 1rem; }
                    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
                    th { background-color: #f1f5f9; }
                    h1, h2, h3, h4 { margin-top: 1.5em; margin-bottom: 0.5em; }
                    p { margin-bottom: 1em; line-height: 1.6; }
                    img { max-width: 100%; height: auto; }
                </style>
            </head>
            <body>
                ${docState.result}
                <script>
                  window.onload = function() { window.print(); window.close(); }
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    }
  };

  const updateBilingual = (updates: Partial<typeof docState.bilingualConfig>) => {
    setDocState(prev => ({
      ...prev,
      bilingualConfig: { ...prev.bilingualConfig, ...updates }
    }));
  };

  return (
    <div className="h-full flex flex-col gap-4">
      {/* Controls Area - White card with soft shadow */}
      <div className="bg-white/90 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-white/50 relative z-10">
        <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
          
          <div className="flex-1 w-full">
            <h3 className="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2">
              Upload Tài Liệu
            </h3>
            <p className="text-sm text-slate-500 mb-4">Hỗ trợ PDF, DOCX, Images, TXT. Kéo thả hoặc chọn file.</p>
            
            <div className="flex gap-4 items-center">
                <label 
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`flex-1 cursor-pointer flex items-center justify-center gap-3 px-4 py-8 border-2 border-dashed rounded-xl transition-all duration-300 
                    ${isDragging 
                      ? 'border-purple-500 bg-purple-50 scale-[1.01] shadow-inner' 
                      : 'border-slate-300 hover:border-purple-400 hover:bg-slate-50 bg-slate-50/50'
                    }`}
                >
                    <input 
                        type="file" 
                        className="hidden" 
                        accept={SUPPORTED_FILE_TYPES.join(',')}
                        onChange={handleFileChange}
                    />
                    <div className="text-center pointer-events-none">
                        {docState.file ? (
                            <div className="flex flex-col items-center gap-2 text-indigo-600 font-semibold animate-in fade-in zoom-in duration-300">
                                <CheckCircle className="w-8 h-8 text-green-500" />
                                <span className="text-slate-700 bg-white/80 px-3 py-1 rounded-full shadow-sm border border-slate-100">{docState.file.name}</span>
                            </div>
                        ) : (
                            <div className={`flex flex-col items-center transition-colors ${isDragging ? 'text-purple-600' : 'text-slate-400'}`}>
                                <div className={`p-3 rounded-full mb-2 ${isDragging ? 'bg-purple-100' : 'bg-slate-100'}`}>
                                   <Upload className={`w-6 h-6 ${isDragging ? 'animate-bounce' : ''}`} />
                                </div>
                                <span className="font-medium text-slate-600">Nhấp hoặc kéo thả file vào đây</span>
                            </div>
                        )}
                    </div>
                </label>
            </div>
          </div>

          <div className="w-full md:w-auto flex flex-col gap-3 min-w-[280px]">
            <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Chọn ngôn ngữ đích</label>
                <div className="relative">
                  <select 
                      value={docState.targetLanguage}
                      onChange={(e) => setDocState({...docState, targetLanguage: e.target.value})}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none shadow-sm appearance-none"
                  >
                      {Object.values(TargetLanguage).map(lang => (
                          <option key={lang} value={lang}>{lang}</option>
                      ))}
                  </select>
                  <div className="absolute right-3 top-3 pointer-events-none">
                     <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                  </div>
                </div>
            </div>
            
            {/* Bilingual Toggle & Settings */}
            <div className="relative">
                <div className="flex items-center justify-between bg-slate-50/80 p-2.5 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2">
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                                type="checkbox" 
                                className="sr-only peer" 
                                checked={docState.bilingualConfig.enabled}
                                onChange={(e) => updateBilingual({ enabled: e.target.checked })}
                                disabled={docState.targetLanguage === TargetLanguage.ORIGINAL}
                            />
                            <div className="w-10 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-indigo-500 peer-checked:to-purple-500"></div>
                            <span className={`ml-2 text-sm font-semibold ${docState.targetLanguage === TargetLanguage.ORIGINAL ? 'text-slate-400' : 'text-slate-700'}`}>
                                Dịch song ngữ
                            </span>
                        </label>
                    </div>
                    <button 
                        onClick={() => setShowBilingualSettings(!showBilingualSettings)}
                        disabled={!docState.bilingualConfig.enabled || docState.targetLanguage === TargetLanguage.ORIGINAL}
                        className="flex items-center gap-1.5 text-indigo-600 hover:text-indigo-700 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold transition-colors uppercase tracking-wide px-2 py-1 rounded hover:bg-indigo-50"
                        title="Translation Settings"
                    >
                        <Settings className="w-3.5 h-3.5" />
                        Định dạng
                    </button>
                </div>

                {/* Settings Popover */}
                {showBilingualSettings && (
                    <div ref={settingsRef} className="absolute right-0 top-14 w-80 bg-white rounded-2xl shadow-2xl border border-indigo-100 p-5 z-50 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-100">
                            <h4 className="font-bold text-slate-800 flex items-center gap-2">
                              <Type className="w-4 h-4 text-indigo-500" />
                              Cấu hình văn bản
                            </h4>
                        </div>

                        {/* Font Selection */}
                        <div className="mb-4">
                            <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase">Phông chữ</label>
                            <div className="relative">
                                <select 
                                    value={docState.bilingualConfig.font}
                                    onChange={(e) => updateBilingual({ font: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-3 pr-3 py-2 text-sm outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                    {FONTS.map(f => <option key={f} value={f}>{f}</option>)}
                                </select>
                            </div>
                        </div>

                        {/* Layout Order */}
                        <div className="mb-4">
                             <label className="block text-xs font-bold text-slate-500 mb-2 uppercase">Thứ tự hiển thị</label>
                             <div className="space-y-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                                <label className="flex items-center gap-2 text-sm cursor-pointer hover:text-indigo-600 transition-colors">
                                    <input 
                                        type="radio" 
                                        name="layout" 
                                        checked={docState.bilingualConfig.layout === 'original_first'}
                                        onChange={() => updateBilingual({ layout: 'original_first' })}
                                        className="text-indigo-600 focus:ring-indigo-500"
                                    />
                                    <span>Gốc <span className="text-slate-400 mx-1">→</span> Đích</span>
                                </label>
                                <label className="flex items-center gap-2 text-sm cursor-pointer hover:text-indigo-600 transition-colors">
                                    <input 
                                        type="radio" 
                                        name="layout" 
                                        checked={docState.bilingualConfig.layout === 'translation_first'}
                                        onChange={() => updateBilingual({ layout: 'translation_first' })}
                                        className="text-indigo-600 focus:ring-indigo-500"
                                    />
                                    <span>Đích <span className="text-slate-400 mx-1">→</span> Gốc</span>
                                </label>
                             </div>
                        </div>

                        {/* Color Picker */}
                        <div className="mb-4">
                            <label className="block text-xs font-bold text-slate-500 mb-2 uppercase">Màu văn bản dịch</label>
                            <div className="flex gap-2 justify-between bg-slate-50 p-2 rounded-lg border border-slate-100">
                                {COLORS.map((c) => (
                                    <button
                                        key={c.name}
                                        onClick={() => updateBilingual({ targetColor: c.value })}
                                        className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${docState.bilingualConfig.targetColor === c.value ? 'border-slate-800 scale-110 ring-2 ring-indigo-200' : 'border-transparent'}`}
                                        style={{ backgroundColor: c.value }}
                                        title={c.name}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Text Styles */}
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-2 uppercase">Kiểu chữ</label>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => updateBilingual({ targetStyle: { ...docState.bilingualConfig.targetStyle, bold: !docState.bilingualConfig.targetStyle.bold } })}
                                    className={`flex-1 py-2 rounded-lg border flex items-center justify-center transition-all ${docState.bilingualConfig.targetStyle.bold ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                                >
                                    <Bold className="w-4 h-4" />
                                </button>
                                <button
                                    onClick={() => updateBilingual({ targetStyle: { ...docState.bilingualConfig.targetStyle, italic: !docState.bilingualConfig.targetStyle.italic } })}
                                    className={`flex-1 py-2 rounded-lg border flex items-center justify-center transition-all ${docState.bilingualConfig.targetStyle.italic ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                                >
                                    <Italic className="w-4 h-4" />
                                </button>
                                <button
                                    onClick={() => updateBilingual({ targetStyle: { ...docState.bilingualConfig.targetStyle, underline: !docState.bilingualConfig.targetStyle.underline } })}
                                    className={`flex-1 py-2 rounded-lg border flex items-center justify-center transition-all ${docState.bilingualConfig.targetStyle.underline ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                                >
                                    <Underline className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <button
                onClick={handleProcess}
                disabled={!docState.file || docState.isProcessing}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-4 py-3 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-200 hover:shadow-xl font-semibold transform hover:-translate-y-0.5"
            >
                {docState.isProcessing ? (
                    <><RefreshCw className="w-5 h-5 animate-spin" /> Processing...</>
                ) : (
                    <><Play className="w-5 h-5 fill-current" /> Start Analysis</>
                )}
            </button>
          </div>
        </div>
      </div>

      {/* Workspace Split */}
      <div className="flex-1 flex flex-col gap-4 min-h-0">
        {/* Right: Result */}
        <div className="flex-1 bg-white/90 backdrop-blur-sm rounded-2xl shadow-sm border border-white/50 flex flex-col overflow-hidden">
             <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                 <h4 className="font-bold text-slate-700 flex items-center gap-2">
                    <div className="p-1.5 bg-emerald-100 rounded-lg">
                      <FileText className="w-4 h-4 text-emerald-600" />
                    </div>
                    Kết Quả
                 </h4>
                 {docState.result && (
                     <div className="flex gap-2">
                         <button 
                            onClick={handleDownloadDoc} 
                            className="text-xs flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 text-blue-700 transition-colors font-semibold"
                            title="Download as Word Document"
                         >
                             <FileDown className="w-4 h-4" /> DOC
                         </button>
                         <button 
                            onClick={handleDownloadPdf} 
                            className="text-xs flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 text-red-700 transition-colors font-semibold"
                            title="Print or Save as PDF"
                         >
                             <Printer className="w-4 h-4" /> PDF
                         </button>
                     </div>
                 )}
             </div>
             <div className="flex-1 overflow-y-auto p-8 bg-white/50">
                {docState.error ? (
                    <div className="flex items-center gap-3 text-red-600 bg-red-50 p-4 rounded-xl border border-red-100">
                        <AlertCircle className="w-6 h-6 flex-shrink-0" />
                        <p>{docState.error}</p>
                    </div>
                ) : docState.result ? (
                    <div 
                        className="prose prose-slate max-w-none prose-headings:text-slate-800 prose-p:text-slate-600 prose-a:text-indigo-600 prose-table:border-collapse prose-th:bg-slate-50 prose-th:p-3 prose-td:p-3 prose-td:border prose-td:border-slate-200 prose-img:rounded-xl prose-img:shadow-sm"
                        dangerouslySetInnerHTML={{ __html: docState.result }}
                    />
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300">
                        <FileText className="w-16 h-16 mb-4 opacity-10" />
                        <p className="font-medium text-slate-400">Kết quả phân tích sẽ hiển thị tại đây</p>
                    </div>
                )}
             </div>
        </div>
      </div>
    </div>
  );
};