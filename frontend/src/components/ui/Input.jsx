export default function Input({ label, name, type = 'text', value, onChange, placeholder, error, required = false }) {
  return (
    <div className="input-group">
      {label && <label htmlFor={name}>{label}</label>}
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
      />
      {error && <span className="error">{error}</span>}
    </div>
  );
}
