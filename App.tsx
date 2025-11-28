import React from 'react';
import { FileText, Cpu } from 'lucide-react';
import { DocumentProcessor } from './components/DocumentProcessor';
import { FloatingChatWidget } from './components/FloatingChatWidget';

const App: React.FC = () => {
  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50 text-slate-800 font-sans">
      {/* Sidebar Navigation - Gradient Theme */}
      <nav className="w-20 bg-gradient-to-b from-indigo-900 to-purple-900 flex flex-col items-center py-6 gap-6 shadow-2xl z-20 border-r border-white/10">
        <div className="mb-4">
          <div className="w-10 h-10 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center shadow-inner border border-white/20">
            <Cpu className="text-white w-6 h-6" />
          </div>
        </div>

        <button
          className="p-3 rounded-xl transition-all duration-300 bg-white/20 text-white shadow-lg backdrop-blur-md border border-white/20 group relative cursor-default"
        >
          <FileText className="w-6 h-6" />
          <span className="absolute left-16 bg-slate-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none shadow-xl">
            OCR & Translate
          </span>
        </button>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Top Bar - Glassmorphism */}
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-purple-100 flex items-center justify-between px-6 flex-shrink-0 z-10 sticky top-0">
          <div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
              Phiên dịch và OCR Tài Liệu
            </h1>
            <p className="text-xs text-slate-500 font-medium">AI team IPC E&C</p>
          </div>
          <div className="flex items-center gap-3">
             <div className="px-3 py-1 bg-green-100/50 text-green-700 text-xs font-bold rounded-full border border-green-200 flex items-center gap-1 shadow-sm">
               <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
               System Online
             </div>
          </div>
        </header>

        {/* Content Container */}
        <div className="flex-1 p-4 md:p-6 overflow-hidden relative">
           <DocumentProcessor />
        </div>
        
        {/* Floating Chat Widget */}
        <FloatingChatWidget />
      </main>
    </div>
  );
};

export default App;