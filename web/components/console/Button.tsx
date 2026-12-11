import type { ButtonHTMLAttributes } from 'react';

type Variant = 'default' | 'primary' | 'danger';

/** [ EXECUTE ]：一個畫面只能有一顆 primary；danger 只給停止／刪除 */
export function Button({ variant = 'default', children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button {...rest} className={`btn btn-${variant} ${className}`}>
      [ {typeof children === 'string' ? children.toUpperCase() : children} ]
    </button>
  );
}
