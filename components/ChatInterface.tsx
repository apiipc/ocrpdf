import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Search, Loader2, Paperclip, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { streamChatResponse } from '../services/geminiService';
import { ChatMessage } from '../types';

interface ChatInterfaceProps {
  onClose?: () => void;
  isWidget?: boolean;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ onClose, isWidget = false }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      content: "Xin chào! Tôi là trợ lý IPC E&C chuyên về tài liệu. Bạn cần tôi giúp gì với file vừa tải lên không?",
      timestamp: Date.now()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if ((!input.trim() && !attachedFile) || isLoading) return;

    const userMsgId = Date.now().toString();
    const newUserMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: input,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, newUserMsg]);
    setInput('');
    setIsLoading(true);

    const modelMsgId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, {
      id: modelMsgId,
      role: 'model',
      content: '',
      timestamp: Date.now()
    }]);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const stream = streamChatResponse(history, newUserMsg.content, useSearch, attachedFile || undefined);
      
      let fullContent = '';
      let sources: {uri: string, title: string}[] = [];

      for await (const chunk of stream) {
        const text = chunk.text || '';
        fullContent += text;
        
        const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (groundingChunks) {
          groundingChunks.forEach((c: any) => {
             if (c.web) {
               sources.push({ uri: c.web.uri, title: c.web.title });
             }
          });
        }

        setMessages(prev => 
          prev.map(msg => 
            msg.id === modelMsgId 
              ? { ...msg, content: fullContent, sources: sources.length > 0 ? sources : undefined } 
              : msg
          )
        );
      }
      setAttachedFile(null);
    } catch (error) {
      console.error("Chat Error:", error);
      setMessages(prev => 
        prev.map(msg => 
          msg.id === modelMsgId 
            ? { ...msg, content: "Xin lỗi, tôi gặp lỗi khi xử lý yêu cầu.", isError: true } 
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setAttachedFile(e.target.files[0]);
    }
  };

  return (
    <div className={`flex flex-col h-full bg-white shadow-2xl border border-slate-200 overflow-hidden font-sans ${isWidget ? 'rounded-2xl border-white/50' : 'rounded-xl'}`}>
      {/* Header - Gradient */}
      <div className={`p-4 border-b border-purple-100 bg-gradient-to-r from-slate-50 to-purple-50 flex items-center justify-between ${isWidget ? 'cursor-move' : ''}`} id="chat-header-drag">
        <h2 className="font-bold text-slate-800 flex items-center gap-2">
          <div className="p-1.5 bg-white rounded-lg shadow-sm">
             <Bot className="w-5 h-5 text-indigo-600" />
          </div>
          AI Assistant
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setUseSearch(!useSearch)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
              useSearch 
                ? 'bg-blue-100 text-blue-700 border border-blue-200' 
                : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Search className="w-3 h-3" />
            {useSearch ? 'Search On' : 'Off'}
          </button>
          {onClose && (
            <button 
              onClick={onClose}
              className="p-1.5 hover:bg-red-50 hover:text-red-500 rounded-full text-slate-400 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-slate-50/50">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm border border-white ${
              msg.role === 'user' ? 'bg-indigo-100' : 'bg-white'
            }`}>
              {msg.role === 'user' ? <User className="w-5 h-5 text-indigo-600" /> : <Bot className="w-5 h-5 text-emerald-600" />}
            </div>
            
            <div className={`max-w-[85%] rounded-2xl p-4 shadow-sm ${
              msg.role === 'user' 
                ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white rounded-tr-none shadow-indigo-200' 
                : 'bg-white text-slate-700 rounded-tl-none border border-slate-100'
            }`}>
              {msg.isError ? (
                <p className="text-red-100 bg-red-500/10 p-2 rounded">{msg.content}</p>
              ) : (
                <div className={`prose prose-sm max-w-none ${msg.role === 'user' ? 'prose-invert' : 'prose-p:text-slate-600'}`}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {msg.content}
                  </ReactMarkdown>
                </div>
              )}

              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-3 pt-3 border-t border-black/10 text-xs">
                  <p className="font-semibold mb-1 opacity-70">Nguồn:</p>
                  <div className="flex flex-wrap gap-2">
                    {msg.sources.map((source, idx) => (
                      <a 
                        key={idx} 
                        href={source.uri} 
                        target="_blank" 
                        rel="noreferrer"
                        className="bg-black/5 hover:bg-black/10 px-2 py-1 rounded truncate max-w-[200px] block transition-colors"
                      >
                        {source.title || source.uri}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3">
             <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-sm border border-white">
               <Bot className="w-5 h-5 text-emerald-600" />
             </div>
             <div className="bg-white rounded-2xl rounded-tl-none p-4 flex items-center shadow-sm border border-slate-100">
               <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
               <span className="ml-2 text-sm text-slate-500 font-medium">Đang suy nghĩ...</span>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-white border-t border-slate-100">
        {attachedFile && (
           <div className="mb-2 flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-lg w-fit text-sm border border-indigo-100 text-indigo-700">
             <Paperclip className="w-3.5 h-3.5" />
             <span className="truncate max-w-[200px] font-medium">{attachedFile.name}</span>
             <button onClick={() => setAttachedFile(null)} className="text-indigo-400 hover:text-red-500">
               <X className="w-3.5 h-3.5" />
             </button>
           </div>
        )}
        <div className="flex gap-2">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            className="hidden" 
            accept="image/*,application/pdf"
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-3 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
            title="Đính kèm ảnh hoặc PDF"
          >
            <Paperclip className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={useSearch ? "Hỏi (Có tìm kiếm Google)..." : "Nhập tin nhắn..."}
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all text-sm"
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={(!input.trim() && !attachedFile) || isLoading}
            className="p-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-indigo-200 transform hover:scale-105"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};