import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X } from 'lucide-react';
import { ChatInterface } from './ChatInterface';

export const FloatingChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ x: window.innerWidth - 80, y: window.innerHeight - 100 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const buttonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPosition({ x: window.innerWidth - 80, y: window.innerHeight - 100 });
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        e.preventDefault();
        const newX = e.clientX - dragStartRef.current.x;
        const newY = e.clientY - dragStartRef.current.y;
        
        const boundedX = Math.max(20, Math.min(window.innerWidth - 60, newX));
        const boundedY = Math.max(20, Math.min(window.innerHeight - 60, newY));

        setPosition({ x: boundedX, y: boundedY });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const toggleChat = (e: React.MouseEvent) => {
    if (!isDragging) {
      setIsOpen(!isOpen);
    }
  };

  return (
    <>
      {/* Draggable Button */}
      <div 
        ref={buttonRef}
        style={{ 
          position: 'fixed', 
          left: position.x, 
          top: position.y,
          transform: 'translate(-50%, -50%)',
          zIndex: 50,
          cursor: isDragging ? 'grabbing' : 'grab',
          touchAction: 'none'
        }}
        onMouseDown={handleMouseDown}
        className="group"
      >
        <button
          onClick={toggleChat}
          className={`w-16 h-16 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 border-2 border-white/20 ${
            isOpen 
              ? 'bg-white text-indigo-600 rotate-90 scale-90' 
              : 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white hover:scale-110 hover:shadow-indigo-500/50'
          }`}
        >
          {isOpen ? <X className="w-7 h-7" /> : <MessageSquare className="w-8 h-8 fill-current" />}
        </button>
      </div>

      {/* Chat Window */}
      {isOpen && (
        <div 
          style={{
            position: 'fixed',
            left: position.x,
            top: position.y,
            transform: `translate(${position.x > window.innerWidth / 2 ? 'calc(-100% - 24px)' : '24px'}, ${position.y > window.innerHeight / 2 ? 'calc(-100% - 24px)' : '24px'})`,
            zIndex: 49
          }}
          className="w-[400px] h-[600px] max-w-[90vw] max-h-[80vh] animate-in fade-in zoom-in-95 duration-200 drop-shadow-2xl"
        >
          <ChatInterface onClose={() => setIsOpen(false)} isWidget={true} />
        </div>
      )}
    </>
  );
};