import { getMadagascarPhoneDigits } from '../utils/malagasy-phone.js';

export default function MadagascarPhoneInput({ value, onChange, style }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #d1d5db', borderRadius: '8px', overflow: 'hidden', ...style }}>
      <span style={{ padding: '0.6rem 0.75rem', color: '#4b5563', background: '#f9fafb', borderRight: '1px solid #d1d5db' }}>+261</span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        aria-label="Numéro malgache sans indicatif"
        placeholder="341234567"
        pattern="[0-9]{9}"
        title="Saisissez exactement 9 chiffres après +261."
        maxLength={16}
        value={getMadagascarPhoneDigits(value)}
        onChange={(event) => {
          const digits = getMadagascarPhoneDigits(event.target.value);
          onChange(digits ? `+261${digits}` : '');
        }}
        style={{ flex: 1, minWidth: 0, padding: '0.6rem', border: 0, outline: 'none' }}
      />
    </div>
  );
}
