import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function PasswordInput({
  value,
  onChange,
  placeholder = 'Enter password',
  className = 'form-control',
  autoFocus = false,
  id,
  name,
  autoComplete,
  ariaLabel = 'Password',
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="position-relative">
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        className={`${className} pe-5`}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        aria-label={ariaLabel}
      />
      <button
        type="button"
        className="btn btn-link text-secondary position-absolute top-50 end-0 translate-middle-y px-2 py-1 d-inline-flex align-items-center justify-content-center"
        style={{ zIndex: 5 }}
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}
