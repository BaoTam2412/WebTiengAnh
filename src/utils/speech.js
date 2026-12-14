/**
 * Phát âm từ hoặc câu tiếng Anh bằng Web Speech API của trình duyệt.
 */
export function speakEnglish(text, rate = 0.95) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  if (!text || !text.trim()) return false;

  // Bỏ tiền tố VD:/Ex: và phần ghi chú/dịch trong ngoặc đơn, ví dụ: "destructive (adj)" -> "destructive"
  const cleanText = text
    .replace(/^(vd|ví dụ|ex|example)\s*[:.-]\s*/gim, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanText) return false;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'en-US';
  utterance.rate = rate;
  utterance.pitch = 1;

  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang === 'en-US' && v.name.includes('Google')) ||
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang.startsWith('en'));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  window.speechSynthesis.speak(utterance);
  return true;
}
