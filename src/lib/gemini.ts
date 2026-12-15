import { GoogleGenAI, type Chat } from '@google/genai';

const apiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || '';

export const isGeminiConfigured = apiKey.length > 0;

let client: GoogleGenAI | null = null;
const getClient = () => (client ??= new GoogleGenAI({ apiKey }));

export const createChat = (): Chat =>
  getClient().chats.create({
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction:
        'You are a specialized placement preparation assistant for BITS Pilani MBA students. You focus on Analytics, Finance, and Consulting interview prep. Be professional, encouraging, and concise.',
    },
  });

export const sendMessageStream = (chat: Chat, message: string) => chat.sendMessageStream({ message });
