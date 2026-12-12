import React, { forwardRef } from 'react';

/**
 * A glass-looking card, drawn with CSS only (see `.soft-glass`).
 * Cards sit on a smooth gradient, where a real backdrop blur would look the
 * same but cost a lot on scroll, so only floating chrome (header, tab bar,
 * menus, drawers) blurs what's behind it.
 * When it has an onClick it also behaves as a button for keyboard users.
 */
const GlassCard = forwardRef(function GlassCard(
  { onClick, onKeyDown, role, tabIndex, className = '', ...props },
  ref
) {
  const clickable = typeof onClick === 'function';
  return (
    <div
      ref={ref}
      className={`soft-glass ${className}`}
      onClick={onClick}
      role={role ?? (clickable ? 'button' : undefined)}
      tabIndex={tabIndex ?? (clickable ? 0 : undefined)}
      onKeyDown={
        onKeyDown ??
        (clickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined)
      }
      {...props}
    />
  );
});

export default GlassCard;
