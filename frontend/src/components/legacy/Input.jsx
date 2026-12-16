import { useId } from 'react';

import { cn } from '~/utils/cn';

const Input = ({ label, icon: Icon, error, helperText, wrapperClassName, className, id, ...props }) => {
  const autoId = useId();
  const inputId = id || props.name || autoId;

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={inputId} className="inputLabel">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-500" />
        )}
        <input
          id={inputId}
          className={cn(Icon ? 'inputWithIcon' : 'input', error && 'border-danger-500 focus:ring-danger-500', className)}
          {...props}
        />
      </div>
      {error && <p className="text-caption text-danger-400 mt-1">{error}</p>}
      {!error && helperText && <p className="text-caption text-ink-500 mt-1">{helperText}</p>}
    </div>
  );
};

export default Input;
