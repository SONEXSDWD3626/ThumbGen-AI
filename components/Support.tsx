import React, { useState } from 'react';
import { MessageSquare, Send, X, Headphones } from 'lucide-react';

interface SupportProps {
  // No props needed for floating widget
}

const Support: React.FC<SupportProps> = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<{sender: 'user'|'agent', text: string}[]>([
      { sender: 'agent', text: 'Hello! How can we help you today?' }
  ]);

  const handleSend = () => {
      if (!message.trim()) return;
      setMessages([...messages, { sender: 'user', text: message }]);
      setMessage('');
      
      // Simulate response
      setTimeout(() => {
          setMessages(prev => [...prev, { sender: 'agent', text: 'Thanks for reaching out. An agent will be with you shortly.' }]);
      }, 1000);
  };

  return (
    <>
        {/* Floating Toggle Button */}
        <button 
            onClick={() => setIsOpen(!isOpen)}
            className="fixed bottom-6 right-6 p-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg shadow-indigo-600/30 transition-all z-50 flex items-center justify-center"
        >
            {isOpen ? <X size={24} /> : <MessageSquare size={24} />}
        </button>

        {/* Chat Widget */}
        {isOpen && (
            <div className="fixed bottom-24 right-6 w-80 md:w-96 h-[500px] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden animate-[fadeIn_0.3s_ease-out]">
                <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center gap-3">
                    <div className="p-2 bg-indigo-600 rounded-lg">
                        <Headphones size={20} className="text-white" />
                    </div>
                    <div>
                        <h2 className="font-bold text-white text-sm">Customer Support</h2>
                        <p className="text-[10px] text-slate-400">We typically reply in a few minutes</p>
                    </div>
                    <button onClick={() => setIsOpen(false)} className="ml-auto text-slate-400 hover:text-white">
                        <X size={18} />
                    </button>
                </div>
                
                <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar bg-slate-900/50">
                    {messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] p-3 rounded-2xl text-sm ${msg.sender === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-200 rounded-tl-none'}`}>
                                {msg.text}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="p-3 border-t border-slate-800 bg-slate-950 flex gap-2">
                    <input 
                        className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                        placeholder="Type your message..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    />
                    <button 
                        onClick={handleSend}
                        className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors"
                    >
                        <Send size={18} />
                    </button>
                </div>
            </div>
        )}
    </>
  );
};

export default Support;
