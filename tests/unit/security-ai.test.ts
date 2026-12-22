import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hasSameConsonants } from '@/lib/arabic';
import { decryptSecret, encryptSecret, maskApiKey } from '@/lib/crypto';
import { isBlockedIpAddress, validateAiBaseUrl } from '@/lib/security/ssrf';

describe('AES-256-GCM Secret Encryption', () => {
  const testKeyHex = randomBytes(32).toString('hex');

  it('encrypts and decrypts secrets accurately with unique random IVs', () => {
    const raw = 'sk-proj-super-secret-turats-key-12345';
    const first = encryptSecret(raw, testKeyHex);
    const second = encryptSecret(raw, testKeyHex);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toContain(raw);
    expect(decryptSecret(first, testKeyHex)).toBe(raw);
    expect(decryptSecret(second, testKeyHex)).toBe(raw);
  });

  it('detects tampering on ciphertext or auth tag', () => {
    const encrypted = encryptSecret('sk-test-integrity-check-999', testKeyHex);
    const tampered = {
      ...encrypted,
      authTag: Buffer.from('0000000000000000').toString('base64'),
    };
    expect(() => decryptSecret(tampered, testKeyHex)).toThrow();
  });

  it('masks API keys safely for UI display', () => {
    expect(maskApiKey('sk-proj-abcdef9876')).toBe('sk-••••9876');
    expect(maskApiKey('short')).toBe('••••••••');
  });
});

describe('Anti-SSRF URL & IP Guard', () => {
  it('allows legitimate HTTPS OpenAI-compatible endpoints', () => {
    expect(validateAiBaseUrl('https://api.openai.com/v1').safe).toBe(true);
    expect(validateAiBaseUrl('https://openrouter.ai/api/v1/').normalizedUrl).toBe(
      'https://openrouter.ai/api/v1',
    );
  });

  it('blocks HTTP, localhost, credentials, metadata, and private IP ranges', () => {
    expect(validateAiBaseUrl('http://api.openai.com/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://localhost:3000/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://user:pass@api.openai.com/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://127.0.0.1/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://169.254.169.254/latest/meta-data').safe).toBe(false);
    expect(validateAiBaseUrl('https://10.0.0.12/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://192.168.1.5/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://172.16.0.9/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://[::1]/v1').safe).toBe(false);
    expect(validateAiBaseUrl('https://service.internal/v1').safe).toBe(false);

    expect(isBlockedIpAddress('127.0.0.1')).toBe(true);
    expect(isBlockedIpAddress('8.8.8.8')).toBe(false);
    expect(isBlockedIpAddress('100.64.0.1')).toBe(true);
    expect(isBlockedIpAddress('100.127.255.254')).toBe(true);
    expect(isBlockedIpAddress('100.128.0.1')).toBe(false);
    expect(isBlockedIpAddress('198.18.0.1')).toBe(true);
    expect(isBlockedIpAddress('192.0.0.8')).toBe(true);
    expect(isBlockedIpAddress('64:ff9b::7f00:1')).toBe(true);
  });
});

describe('AI Diacritization Consonant Integrity Check', () => {
  it('accepts identical letters with harakat and rejects mutated text', () => {
    const plain = 'العلم نور يقذفه الله في قلب من يشاء';
    const good = 'اَلْعِلْمُ نُوْرٌ يَقْذِفُهُ اللّٰهُ فِي قَلْبِ مَنْ يَشَاءُ';
    const mutated = 'اَلْعِلْمُ نَارٌ يَقْذِفُهُ اللّٰهُ فِي قَلْبِ مَنْ يَشَاءُ';

    expect(hasSameConsonants(plain, good)).toBe(true);
    expect(hasSameConsonants(plain, mutated)).toBe(false);
  });
});
