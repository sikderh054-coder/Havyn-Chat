import type { ChatMessage, ChatUser } from '../types';
import { callHavynAi } from '../utils/apkFallbacks';

export const HAVYN_AI_ID = 'havyn_ai_official';

const HAVYN_AI_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
  <defs>
    <radialGradient id="bg" cx="35%" cy="25%" r="85%">
      <stop offset="0%" stop-color="#1E293B"/>
      <stop offset="48%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#020617"/>
    </radialGradient>
    <radialGradient id="innerGlow" cx="50%" cy="50%" r="52%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.34"/>
      <stop offset="45%" stop-color="#7C3AED" stop-opacity="0.22"/>
      <stop offset="78%" stop-color="#10B981" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="#0F172A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ringGrad" x1="20" y1="20" x2="236" y2="236" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#22D3EE"/>
      <stop offset="36%" stop-color="#6366F1"/>
      <stop offset="68%" stop-color="#A855F7"/>
      <stop offset="100%" stop-color="#10B981"/>
    </linearGradient>
    <linearGradient id="ringSub" x1="230" y1="30" x2="30" y2="230" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#34D399" stop-opacity="0.85"/>
      <stop offset="50%" stop-color="#22D3EE" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="#8B5CF6" stop-opacity="0.9"/>
    </linearGradient>
    <linearGradient id="starGrad" x1="76" y1="68" x2="180" y2="188" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E0F2FE"/>
      <stop offset="38%" stop-color="#38BDF8"/>
      <stop offset="72%" stop-color="#C4B5FD"/>
      <stop offset="100%" stop-color="#6EE7B7"/>
    </linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <filter id="softBlur" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
  </defs>

  <rect width="256" height="256" rx="128" fill="url(#bg)"/>
  <circle cx="128" cy="128" r="108" fill="url(#innerGlow)"/>

  <!-- Atmospheric neural aura glow -->
  <circle cx="128" cy="128" r="96" stroke="url(#ringGrad)" stroke-width="10" opacity="0.45" filter="url(#softBlur)"/>
  <!-- Primary crisp neural aura ring -->
  <circle cx="128" cy="128" r="98" stroke="url(#ringGrad)" stroke-width="4.5"/>
  <!-- Secondary orbital ring -->
  <circle cx="128" cy="128" r="82" stroke="url(#ringSub)" stroke-width="1.6" stroke-dasharray="6 9" opacity="0.7"/>

  <!-- Subtle specular glass highlight on top-left rim -->
  <path d="M58 76C78 46 112 31 148 34" stroke="#E0F2FE" stroke-width="2.5" stroke-linecap="round" opacity="0.28"/>

  <!-- Micro neural constellation nodes -->
  <circle cx="62" cy="82" r="3" fill="#22D3EE" opacity="0.9"/>
  <circle cx="196" cy="176" r="3" fill="#34D399" opacity="0.9"/>
  <circle cx="190" cy="70" r="2.2" fill="#C4B5FD" opacity="0.85"/>
  <circle cx="66" cy="182" r="2.2" fill="#818CF8" opacity="0.8"/>

  <!-- Flagship 4-point Havyn / Gemini star emblem -->
  <g filter="url(#glow)">
    <path d="M128 58C131.5 96 159 124.5 198 128C159 131.5 131.5 160 128 198C124.5 160 97 131.5 58 128C97 124.5 124.5 96 128 58Z" fill="url(#starGrad)"/>
  </g>
  <!-- Crisp bright core highlight -->
  <path d="M128 84C130.5 108 148 125.5 172 128C148 130.5 130.5 148 128 172C125.5 148 108 130.5 84 128C108 125.5 125.5 108 128 84Z" fill="#FFFFFF" opacity="0.92"/>
  <!-- Secondary top-right sparkle -->
  <path d="M174 66C175.4 76 181 81.6 191 83C181 84.4 175.4 90 174 100C172.6 90 167 84.4 157 83C167 81.6 172.6 76 174 66Z" fill="#BAE6FD" opacity="0.95"/>
</svg>`;

export const HAVYN_AI_AVATAR_URL = `data:image/svg+xml;utf8,${encodeURIComponent(HAVYN_AI_SVG)}`;

export const REMOVED_DEMO_IDS = new Set(['demo_aarav_sen', 'demo_nadia_rahman']);

export const BUILT_IN_CONTACTS: ChatUser[] = [
  {
    userId: HAVYN_AI_ID,
    havynId: 'HVN-AI-0001',
    deviceId: 'HAVYN-CLOUD',
    fullName: 'Havyn AI',
    username: 'havyn.ai',
    pinHash: '',
    bio: 'Official Havyn Chat AI Assistant · Instant replies, summaries, translations & smart drafts.',
    avatar: HAVYN_AI_AVATAR_URL,
    quickNote: 'Ask me anything ✨',
    quickNoteUpdatedAt: Date.now(),
    showActiveStatus: true,
    isOnline: true,
    lastSeen: Date.now(),
    createdAt: Date.now() - 86400000 * 10,
    isOfficial: true,
    isLocalDemo: true,
  },
];

export function isBuiltInContact(userId: string): boolean {
  return userId === HAVYN_AI_ID;
}

export function getSeedMessagesForUser(_currentUserId: string): Record<string, Record<string, ChatMessage>> {
  // 100% clean production inbox — zero dummy seeded messages
  return {};
}

export async function generateSmartAutoReply(params: {
  partner: ChatUser;
  userName: string;
  sentMessage: ChatMessage;
  recentMessages: ChatMessage[];
}): Promise<string> {
  const { userName, sentMessage, recentMessages } = params;

  const lower = (sentMessage.text || '').toLowerCase();
  const askedCreator =
    /(who (made|built|created|owns|developed)|creator|owner|founder|developer|baniyeche|baniyechhe|toiri|কে বানিয়েছে|কে তৈরি|মালিক|বানাইছে|তৈরি করেছে)/.test(
      lower
    );

  if (askedCreator) {
    const isBangla = /[\u0980-\u09FF]|baniyeche|baniyechhe|toiri|ke /.test(lower);
    return isBangla
      ? 'আমি Havyn AI — Havyn Ecosystem (Havyn Store ও Havyn Chat)-এর অংশ হিসেবে Hasib Shikder আমাকে তৈরি করেছেন। ✨'
      : 'I am Havyn AI, created by Hasib Shikder as part of the Havyn Ecosystem (Havyn Store & Havyn Chat). ✨';
  }

  // Try real Havyn AI (Express proxy -> BYOK direct fallback for APK)
  if (sentMessage.type === 'text' && sentMessage.text) {
    try {
      const reply = await callHavynAi({
        prompt: sentMessage.text,
        mode: 'helper',
        partnerName: 'Havyn AI',
        userName,
        contextMessages: recentMessages.slice(-8).map((m) => ({
          sender: m.senderId === HAVYN_AI_ID ? 'Havyn AI' : userName,
          text: m.text || `[${m.type}]`,
        })),
      });
      if (reply) return reply;
    } catch {
      // Fall through cleanly to local instant reply
    }
  }

  if (sentMessage.type === 'doodle') {
    return 'Love that doodle! ✨ That neon glow looks sharp against the chat canvas.';
  }
  if (sentMessage.type === 'audio') {
    return 'Got your voice note! 🎤 Playback and compression are working smoothly.';
  }
  if (sentMessage.type === 'image') {
    return 'Nice photo! 📸 Ready to help if you want a caption, edit idea, or quick analysis.';
  }
  if (sentMessage.type === 'location') {
    return 'Location pin received! 📍 Tap the card anytime to open it on the map.';
  }
  if (sentMessage.type === 'gif') {
    return 'Perfect GIF reaction 😂';
  }
  if (sentMessage.type === 'sticker') {
    return 'Love that sticker! ✨';
  }
  if (lower.includes('theme') || lower.includes('wallpaper')) {
    return 'Tap the ••• menu in the top right and open Customize to explore all 24 themes, 5 fonts, or upload a custom wallpaper with blur & dim controls.';
  }
  if (lower.includes('hi') || lower.includes('hello') || lower.includes('hey')) {
    return `Hey ${userName.split(' ')[0]}! ✨ I’m Havyn AI—ask me anything, draft a message, or translate any chat bubble inline.`;
  }
  return `Got your message! Ask me anything or add your free API key above for full live Havyn AI responses.`;
}
