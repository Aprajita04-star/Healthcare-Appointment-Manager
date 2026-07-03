const ROLES = [
  { id: "patient", label: "Patient", mark: "P", description: "Book and manage visits" },
  { id: "doctor", label: "Doctor", mark: "D", description: "Review your care schedule" },
  { id: "admin", label: "Admin", mark: "A", description: "Manage clinic operations" },
];

export default function RoleSelector({ value, onChange }) {
  return (
    <div className="role-selector" role="radiogroup" aria-label="Choose account type">
      {ROLES.map((role) => {
        const selected = value === role.id;
        return (
          <button
            className={`role-option${selected ? " selected" : ""}`}
            type="button"
            role="radio"
            aria-checked={selected}
            key={role.id}
            onClick={() => onChange(role.id)}
          >
            <span className="role-mark" aria-hidden="true">{role.mark}</span>
            <span className="role-copy">
              <strong>{role.label}</strong>
              <small>{role.description}</small>
            </span>
            <span className={`role-check${selected ? " visible" : ""}`} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
