import { useEffect, useRef, useState } from 'react';
import type { Chat } from '@google/genai';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { createChat, isGeminiConfigured, sendMessageStream } from '../lib/gemini';
import type { ChatMessage } from '../types';

const QUIPS = [
  "🤖 'I'm not lazy, I'm just in energy-saving mode!' - Your AI Assistant",
  "🧠 'Teaching AI to be smart is like teaching a cat to fetch... we're getting there!'",
  "⚡ 'Currently downloading intelligence... 99% complete (stuck at 99% for 3 years)'",
  "🎓 'I'm still in AI school. Please check back after I graduate!'",
  "🔮 'Magic 8-Ball says: Ask again later (when I'm fully trained)'",
  "🚀 'Houston, we have a problem... I'm still learning to fly!'",
  "☕ 'AI Assistant is on a coffee break. BRB in 2-3 business days.'",
  "🎯 'Accuracy: 60% of the time, it works every time... we're working on it!'",
  "🧪 'Warning: This AI is still in beta. Side effects may include random wisdom.'",
  "🎨 'I'm like a Picasso painting - abstract and still being interpreted!'",
];

/**
 * Floating AI assistant. Without VITE_GEMINI_API_KEY it shows the playful
 * "feature under development" popup (the live site's behaviour); with a key
 * it opens a streaming Gemini chat.
 */
const ChatWidget = () => {
  const [open, setOpen] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [quip, setQuip] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      role: 'model',
      text: 'Hi! I am your BITS Placement AI Assistant. Ask me about interview topics, company details, or specific technical concepts.',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatRef = useRef<Chat | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && !chatRef.current) {
      try {
        chatRef.current = createChat();
      } catch (e) {
        console.error('Failed to init chat', e);
        setMessages((m) => [
          ...m,
          { id: 'err', role: 'model', text: 'Error: API Key missing or invalid.', timestamp: new Date(), isError: true },
        ]);
      }
    }
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    if (!input.trim() || !chatRef.current) return;
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: input, timestamp: new Date() };
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setLoading(true);
    try {
      const stream = await sendMessageStream(chatRef.current, userMsg.text);
      const replyId = (Date.now() + 1).toString();
      setMessages((m) => [...m, { id: replyId, role: 'model', text: '', timestamp: new Date() }]);
      let acc = '';
      for await (const chunk of stream) {
        acc += chunk.text || '';
        setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, text: acc } : x)));
      }
    } catch (e) {
      console.error('Chat error', e);
      setMessages((m) => [
        ...m,
        {
          id: Date.now().toString(),
          role: 'model',
          text: "I'm sorry, I encountered an error processing your request. Please try again.",
          timestamp: new Date(),
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const onLauncher = () => {
    if (isGeminiConfigured) {
      setOpen(true);
      return;
    }
    setQuip(QUIPS[Math.floor(Math.random() * QUIPS.length)]);
    setShowModal(true);
  };

  return (
    <>
      {!open && (
        <button
          onClick={onLauncher}
          aria-label="Open AI assistant"
          className="fixed bottom-6 right-6 bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 text-white p-3 rounded-full shadow-2xl hover:scale-110 hover:rotate-12 transition-all duration-300 z-50 flex items-center justify-center border-2 border-white/20"
        >
          <Bot className="w-7 h-7" />
        </button>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in zoom-in-95 fade-in duration-300">
            <div className="text-center space-y-6">
              <div className="flex justify-center">
                <div className="bg-bits-blue/10 p-4 rounded-full">
                  <Bot className="w-12 h-12 text-bits-blue" />
                </div>
              </div>
              <div>
                <h3 className="text-2xl font-bold text-gray-800 mb-2">AI Assistant</h3>
                <p className="text-sm text-gray-500 mb-4">Feature Under Development</p>
              </div>
              <div className="bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border-l-4 border-bits-gold p-5 rounded-lg shadow-sm">
                <p className="text-gray-800 text-base leading-relaxed italic font-medium">{quip}</p>
              </div>
              <div className="text-xs text-gray-400">🚧 We're working hard to bring you an amazing AI experience!</div>
              <button
                onClick={() => setShowModal(false)}
                className="w-full bg-bits-blue text-white py-3 px-6 rounded-xl font-semibold hover:bg-blue-800 transition-colors"
              >
                Got it!
              </button>
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed bottom-6 right-6 w-[90vw] sm:w-[400px] h-[600px] max-h-[80vh] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col z-50 overflow-hidden animate-in slide-in-from-bottom-10 fade-in duration-300">
          <div className="bg-bits-blue text-white p-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-bits-gold" />
              <h3 className="font-bold">BITS Placement AI</h3>
            </div>
            <button onClick={() => setOpen(false)} className="hover:text-bits-gold transition-colors" aria-label="Close chat">
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-4">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] p-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-bits-blue text-white rounded-tr-none'
                      : m.isError
                        ? 'bg-red-100 text-red-800 rounded-tl-none'
                        : 'bg-white text-gray-800 border border-gray-200 shadow-sm rounded-tl-none'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white p-3 rounded-2xl rounded-tl-none border border-gray-200 shadow-sm">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-75" />
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-150" />
                  </div>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <div className="p-4 bg-white border-t border-gray-100">
            <div className="flex gap-2 relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
                placeholder="Ask about questions, SQL..."
                className="flex-1 border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-bits-blue focus:border-transparent bg-gray-50"
                disabled={loading}
              />
              <button
                onClick={send}
                disabled={loading || !input.trim()}
                className="bg-bits-gold text-bits-blue p-3 rounded-xl hover:bg-yellow-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Send"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-center text-gray-400 mt-2">Powered by Gemini 2.5 Flash. Results may vary.</div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatWidget;
